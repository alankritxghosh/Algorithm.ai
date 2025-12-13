#!/bin/bash

#===============================================================================
# THE CRUCIBLE - 3-Stage Stress Protocol
#===============================================================================
#
# Principal SRE Verification Suite for the Citadel Architecture
#
# Stage 1: DURABILITY  - Kill Switch Test (Temporal crash recovery)
# Stage 2: LOAD SPIKE  - DDoS Simulation (500 VUs, P95 < 300ms)
# Stage 3: SECURITY    - Poison Pill Attacks (Zod validation)
#
# Usage:
#   ./scripts/run-crucible.sh              # Run all stages
#   ./scripts/run-crucible.sh --stage 1    # Run only Stage 1 (Durability)
#   ./scripts/run-crucible.sh --stage 2    # Run only Stage 2 (Load)
#   ./scripts/run-crucible.sh --stage 3    # Run only Stage 3 (Security)
#   ./scripts/run-crucible.sh --quick      # Quick mode (skip load test)
#
#===============================================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
RESULTS_DIR="$PROJECT_ROOT/tests/crucible/results"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)

# Defaults
RUN_STAGE_1=true
RUN_STAGE_2=true
RUN_STAGE_3=true
QUICK_MODE=false
TEMPORAL_PID=""
NEXT_PID=""

#===============================================================================
# BANNER
#===============================================================================

print_banner() {
    echo -e "${PURPLE}${BOLD}"
    echo "╔═══════════════════════════════════════════════════════════════════════╗"
    echo "║                                                                       ║"
    echo "║   ████████╗██╗  ██╗███████╗     ██████╗██████╗ ██╗   ██╗ ██████╗      ║"
    echo "║      ██╔══╝██║  ██║██╔════╝    ██╔════╝██╔══██╗██║   ██║██╔════╝      ║"
    echo "║      ██║   ███████║█████╗      ██║     ██████╔╝██║   ██║██║           ║"
    echo "║      ██║   ██╔══██║██╔══╝      ██║     ██╔══██╗██║   ██║██║           ║"
    echo "║      ██║   ██║  ██║███████╗    ╚██████╗██║  ██║╚██████╔╝╚██████╗      ║"
    echo "║      ╚═╝   ╚═╝  ╚═╝╚══════╝     ╚═════╝╚═╝  ╚═╝ ╚═════╝  ╚═════╝      ║"
    echo "║                                                                       ║"
    echo "║                    3-STAGE STRESS PROTOCOL                            ║"
    echo "║                                                                       ║"
    echo "╚═══════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

#===============================================================================
# UTILITIES
#===============================================================================

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[✓]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[⚠]${NC} $1"; }
log_error() { echo -e "${RED}[✗]${NC} $1"; }

log_stage() {
    echo ""
    echo -e "${CYAN}${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${CYAN}${BOLD}  STAGE $1: $2${NC}"
    echo -e "${CYAN}${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
}

#===============================================================================
# ARGUMENT PARSING
#===============================================================================

parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            --stage)
                RUN_STAGE_1=false
                RUN_STAGE_2=false
                RUN_STAGE_3=false
                case $2 in
                    1) RUN_STAGE_1=true ;;
                    2) RUN_STAGE_2=true ;;
                    3) RUN_STAGE_3=true ;;
                    *) log_error "Invalid stage: $2"; exit 1 ;;
                esac
                shift 2
                ;;
            --quick)
                QUICK_MODE=true
                RUN_STAGE_2=false
                shift
                ;;
            --help|-h)
                echo "Usage: $0 [OPTIONS]"
                echo ""
                echo "Options:"
                echo "  --stage N     Run only stage N (1=Durability, 2=Load, 3=Security)"
                echo "  --quick       Skip load test (Stage 2)"
                echo "  --help, -h    Show this help"
                exit 0
                ;;
            *)
                log_error "Unknown option: $1"
                exit 1
                ;;
        esac
    done
}

#===============================================================================
# CLEANUP
#===============================================================================

cleanup() {
    log_info "Cleaning up..."
    
    if [[ -n "$TEMPORAL_PID" ]]; then
        kill "$TEMPORAL_PID" 2>/dev/null || true
    fi
    
    if [[ -n "$NEXT_PID" ]]; then
        kill "$NEXT_PID" 2>/dev/null || true
    fi
    
    log_success "Cleanup complete"
}

trap cleanup EXIT

#===============================================================================
# DEPENDENCY CHECKS
#===============================================================================

check_deps() {
    log_info "Checking dependencies..."
    
    local missing=()
    
    command -v node &>/dev/null || missing+=("node")
    command -v npm &>/dev/null || missing+=("npm")
    
    if $RUN_STAGE_2; then
        command -v k6 &>/dev/null || {
            log_warning "k6 not found - Stage 2 will be skipped"
            RUN_STAGE_2=false
        }
    fi
    
    if [[ ${#missing[@]} -gt 0 ]]; then
        log_error "Missing dependencies: ${missing[*]}"
        exit 1
    fi
    
    log_success "Dependencies OK"
}

#===============================================================================
# ENVIRONMENT SETUP
#===============================================================================

setup_env() {
    log_info "Setting up test environment..."
    
    mkdir -p "$RESULTS_DIR"
    
    cd "$PROJECT_ROOT"
    
    # Check if test deps are installed
    if ! npm list mocha &>/dev/null 2>&1; then
        log_info "Installing test dependencies..."
        npm install --save-dev mocha chai supertest @temporalio/testing uuid @types/mocha @types/chai @types/supertest @types/uuid 2>/dev/null
    fi
    
    log_success "Environment ready"
}

start_temporal() {
    log_info "Checking Temporal server..."
    
    if lsof -i :7233 &>/dev/null; then
        log_success "Temporal already running on :7233"
        return
    fi
    
    log_info "Starting Temporal dev server..."
    
    if command -v temporal &>/dev/null; then
        temporal server start-dev --db-filename "$PROJECT_ROOT/temporal-crucible.db" &>/dev/null &
        TEMPORAL_PID=$!
    else
        npm run temporal:dev &>/dev/null &
        TEMPORAL_PID=$!
    fi
    
    # Wait for Temporal
    for i in {1..30}; do
        if lsof -i :7233 &>/dev/null; then
            log_success "Temporal server ready"
            return
        fi
        sleep 1
    done
    
    log_error "Temporal failed to start"
    exit 1
}

start_next() {
    log_info "Checking Next.js server..."
    
    if lsof -i :3000 &>/dev/null; then
        log_success "Next.js already running on :3000"
        return
    fi
    
    log_info "Starting Next.js dev server..."
    
    cd "$PROJECT_ROOT"
    npm run dev &>/dev/null &
    NEXT_PID=$!
    
    # Wait for Next.js
    for i in {1..60}; do
        if curl -s http://localhost:3000 &>/dev/null; then
            log_success "Next.js server ready"
            return
        fi
        sleep 1
    done
    
    log_warning "Next.js may not be fully ready"
}

#===============================================================================
# STAGE 1: DURABILITY (Kill Switch)
#===============================================================================

run_stage_1() {
    log_stage "1" "DURABILITY - Kill Switch Test"
    
    echo -e "${YELLOW}Testing:${NC}"
    echo "  • Workflow sleep and time advancement"
    echo "  • RetryPolicy enforcement on failures"
    echo "  • Parallel step recovery"
    echo ""
    
    cd "$PROJECT_ROOT"
    
    npx mocha \
        --require ts-node/register \
        --require tsconfig-paths/register \
        --timeout 180000 \
        --exit \
        "tests/crucible/durability.test.ts" \
        2>&1 | tee "$RESULTS_DIR/stage1-durability-$TIMESTAMP.txt"
    
    local exit_code=${PIPESTATUS[0]}
    
    if [[ $exit_code -eq 0 ]]; then
        STAGE_1_RESULT="✅ PASSED"
        log_success "Stage 1 PASSED"
    else
        STAGE_1_RESULT="❌ FAILED"
        log_error "Stage 1 FAILED (exit: $exit_code)"
    fi
    
    return $exit_code
}

#===============================================================================
# STAGE 2: LOAD SPIKE (DDoS Simulation)
#===============================================================================

run_stage_2() {
    log_stage "2" "LOAD SPIKE - DDoS Simulation"
    
    echo -e "${YELLOW}Configuration:${NC}"
    echo "  • Max VUs: 500"
    echo "  • Ramp: 30 seconds"
    echo "  • Target: P95 < 300ms"
    echo "  • Mode: X-Test-Mode (mock responses)"
    echo ""
    
    if ! command -v k6 &>/dev/null; then
        log_warning "k6 not installed, skipping Stage 2"
        STAGE_2_RESULT="⏭️ SKIPPED (no k6)"
        return 0
    fi
    
    cd "$PROJECT_ROOT"
    
    k6 run \
        --env BASE_URL=http://localhost:3000 \
        "tests/crucible/load-spike.js" \
        2>&1 | tee "$RESULTS_DIR/stage2-load-$TIMESTAMP.txt"
    
    local exit_code=${PIPESTATUS[0]}
    
    if [[ $exit_code -eq 0 ]]; then
        STAGE_2_RESULT="✅ PASSED"
        log_success "Stage 2 PASSED - P95 < 300ms"
    else
        STAGE_2_RESULT="❌ FAILED"
        log_error "Stage 2 FAILED - Thresholds not met"
    fi
    
    return $exit_code
}

#===============================================================================
# STAGE 3: SECURITY (Poison Pill)
#===============================================================================

run_stage_3() {
    log_stage "3" "SECURITY - Poison Pill Attacks"
    
    echo -e "${YELLOW}Attack Vectors:${NC}"
    echo "  • Missing retryPolicy (Durability bypass)"
    echo "  • Self-cycle dependencies (A → A)"
    echo "  • SQL/XSS/Template injection"
    echo "  • Resource exhaustion"
    echo "  • Type confusion"
    echo ""
    
    cd "$PROJECT_ROOT"
    
    npx mocha \
        --require ts-node/register \
        --require tsconfig-paths/register \
        --timeout 60000 \
        --exit \
        "tests/crucible/security.test.ts" \
        2>&1 | tee "$RESULTS_DIR/stage3-security-$TIMESTAMP.txt"
    
    local exit_code=${PIPESTATUS[0]}
    
    if [[ $exit_code -eq 0 ]]; then
        STAGE_3_RESULT="✅ PASSED"
        log_success "Stage 3 PASSED - All attacks blocked"
    else
        STAGE_3_RESULT="❌ FAILED"
        log_error "Stage 3 FAILED (exit: $exit_code)"
    fi
    
    return $exit_code
}

#===============================================================================
# MAIN
#===============================================================================

main() {
    print_banner
    
    parse_args "$@"
    
    log_info "Project Root: $PROJECT_ROOT"
    log_info "Results Dir: $RESULTS_DIR"
    log_info "Timestamp: $TIMESTAMP"
    
    if $QUICK_MODE; then
        log_info "Quick Mode: Stage 2 (Load) will be skipped"
    fi
    
    # Setup
    check_deps
    setup_env
    
    # Start services
    if $RUN_STAGE_1; then
        start_temporal
    fi
    
    if $RUN_STAGE_2 || $RUN_STAGE_3; then
        start_next
    fi
    
    # Track success
    OVERALL_SUCCESS=true
    
    # Run stages
    if $RUN_STAGE_1; then
        run_stage_1 || OVERALL_SUCCESS=false
    else
        STAGE_1_RESULT="⏭️ SKIPPED"
    fi
    
    if $RUN_STAGE_2; then
        run_stage_2 || OVERALL_SUCCESS=false
    else
        STAGE_2_RESULT="${STAGE_2_RESULT:-⏭️ SKIPPED}"
    fi
    
    if $RUN_STAGE_3; then
        run_stage_3 || OVERALL_SUCCESS=false
    else
        STAGE_3_RESULT="⏭️ SKIPPED"
    fi
    
    # Final Report
    echo ""
    echo -e "${PURPLE}${BOLD}"
    echo "╔═══════════════════════════════════════════════════════════════════════╗"
    echo "║                    THE CRUCIBLE - FINAL REPORT                        ║"
    echo "╠═══════════════════════════════════════════════════════════════════════╣"
    printf "║  Stage 1 (Durability):  %-46s║\n" "$STAGE_1_RESULT"
    printf "║  Stage 2 (Load Spike):  %-46s║\n" "$STAGE_2_RESULT"
    printf "║  Stage 3 (Security):    %-46s║\n" "$STAGE_3_RESULT"
    echo "╠═══════════════════════════════════════════════════════════════════════╣"
    
    if $OVERALL_SUCCESS; then
        echo "║                                                                       ║"
        echo "║          🏆 ALL STAGES PASSED - CITADEL VERIFIED 🏆                  ║"
        echo "║                                                                       ║"
        echo "╚═══════════════════════════════════════════════════════════════════════╝"
        echo -e "${NC}"
        exit 0
    else
        echo "║                                                                       ║"
        echo "║          ⚠️  SOME STAGES FAILED - REVIEW REQUIRED ⚠️                  ║"
        echo "║                                                                       ║"
        echo "╚═══════════════════════════════════════════════════════════════════════╝"
        echo -e "${NC}"
        exit 1
    fi
}

main "$@"
