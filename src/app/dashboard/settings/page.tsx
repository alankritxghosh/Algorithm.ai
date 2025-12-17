"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMounted } from "@/lib/hooks/use-mounted";
import {
  Settings,
  User,
  Bell,
  Shield,
  Palette,
  Database,
  CreditCard,
  HelpCircle,
  ChevronRight,
  Mail,
  Lock,
  Moon,
  Sun,
  Loader2,
  Save,
  ExternalLink,
  Check,
  AlertCircle,
} from "lucide-react";

interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  plan_id: string;
  subscription_status: string;
  notifications_email: boolean;
  notifications_updates: boolean;
  notifications_marketing: boolean;
  theme: string;
  timezone: string;
}

interface Usage {
  plan_id: string;
  monthly_limit: number;
  current_spend: number;
  remaining: number;
  subscription_status: string;
}

interface Stats {
  agents: { total: number; deployed: number };
  executions: number;
}

const settingsSections = [
  {
    id: "profile",
    label: "Profile",
    icon: <User className="h-4 w-4" />,
    description: "Manage your account details",
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: <Bell className="h-4 w-4" />,
    description: "Configure alert preferences",
  },
  {
    id: "security",
    label: "Security",
    icon: <Shield className="h-4 w-4" />,
    description: "Password and authentication",
  },
  {
    id: "appearance",
    label: "Appearance",
    icon: <Palette className="h-4 w-4" />,
    description: "Theme and display settings",
  },
  {
    id: "usage",
    label: "Usage & Billing",
    icon: <CreditCard className="h-4 w-4" />,
    description: "View usage and manage billing",
  },
  {
    id: "data",
    label: "Data & Export",
    icon: <Database className="h-4 w-4" />,
    description: "Export or delete your data",
  },
];

export default function SettingsPage() {
  const mounted = useMounted();
  const [activeSection, setActiveSection] = useState("profile");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Profile data
  const [profile, setProfile] = useState<Profile | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  
  // Form state
  const [fullName, setFullName] = useState("");
  const [notificationsEmail, setNotificationsEmail] = useState(true);
  const [notificationsUpdates, setNotificationsUpdates] = useState(true);
  const [notificationsMarketing, setNotificationsMarketing] = useState(false);

  // Fetch profile on mount
  useEffect(() => {
    async function fetchProfile() {
      try {
        const response = await fetch("/api/profile");
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            setProfile(data.profile);
            setUsage(data.usage);
            setStats(data.stats);
            
            // Set form state from profile
            setFullName(data.profile.full_name || "");
            setNotificationsEmail(data.profile.notifications_email ?? true);
            setNotificationsUpdates(data.profile.notifications_updates ?? true);
            setNotificationsMarketing(data.profile.notifications_marketing ?? false);
          }
        }
      } catch (err) {
        console.error("Failed to fetch profile:", err);
        setError("Failed to load profile");
      } finally {
        setIsLoading(false);
      }
    }

    if (mounted) {
      fetchProfile();
    }
  }, [mounted]);

  // Save profile
  const handleSaveProfile = async () => {
    setIsSaving(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setProfile(data.profile);
          setSaveSuccess(true);
          setTimeout(() => setSaveSuccess(false), 3000);
        }
      } else {
        setError("Failed to save changes");
      }
    } catch (err) {
      setError("Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  // Save notifications
  const handleSaveNotifications = async () => {
    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notifications_email: notificationsEmail,
          notifications_updates: notificationsUpdates,
          notifications_marketing: notificationsMarketing,
        }),
      });

      if (response.ok) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      setError("Failed to save notifications");
    } finally {
      setIsSaving(false);
    }
  };

  if (!mounted || isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-zinc-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex">
      {/* Settings Sidebar */}
      <div className="w-64 border-r border-zinc-800/60 bg-zinc-950 flex flex-col">
        <div className="px-6 py-5 border-b border-zinc-800/60">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-zinc-700 to-zinc-800 flex items-center justify-center">
              <Settings className="h-5 w-5 text-zinc-300" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Settings</h2>
              <p className="text-xs text-zinc-500">Manage your preferences</p>
            </div>
          </div>
        </div>

        <ScrollArea className="flex-1 py-3">
          <div className="px-3 space-y-1">
            {settingsSections.map((section) => (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all text-left
                  ${activeSection === section.id
                    ? "bg-zinc-800/80 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50"
                  }
                `}
              >
                {section.icon}
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{section.label}</p>
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>

        {/* Help Link */}
        <div className="p-3 border-t border-zinc-800/60">
          <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 transition-all">
            <HelpCircle className="h-4 w-4" />
            <span>Help & Support</span>
            <ExternalLink className="h-3 w-3 ml-auto" />
          </button>
        </div>
      </div>

      {/* Settings Content */}
      <ScrollArea className="flex-1">
        <div className="p-8 max-w-2xl">
          {/* Success/Error Messages */}
          {saveSuccess && (
            <div className="mb-4 p-3 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-sm flex items-center gap-2">
              <Check className="h-4 w-4" />
              Changes saved successfully
            </div>
          )}
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          {activeSection === "profile" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold text-zinc-100 mb-1">Profile Settings</h3>
                <p className="text-sm text-zinc-400">Manage your personal information</p>
              </div>

              <Card className="bg-zinc-900/50 border-zinc-800/80 p-6 space-y-5">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white text-xl font-bold">
                    {fullName ? fullName.charAt(0).toUpperCase() : profile?.email?.charAt(0).toUpperCase() || "U"}
                  </div>
                  <div>
                    <Button variant="outline" size="sm" className="border-zinc-700 text-zinc-300">
                      Change Avatar
                    </Button>
                  </div>
                </div>

                <div className="grid gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300">Full Name</label>
                    <Input
                      placeholder="Your name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="bg-zinc-950 border-zinc-800 focus-visible:ring-violet-500/50"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                      <Input
                        type="email"
                        value={profile?.email || ""}
                        disabled
                        className="pl-10 bg-zinc-950 border-zinc-800 text-zinc-500"
                      />
                    </div>
                    <p className="text-xs text-zinc-500">Email cannot be changed</p>
                  </div>
                </div>
              </Card>

              <div className="flex justify-end">
                <Button 
                  className="bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25"
                  disabled={isSaving}
                  onClick={handleSaveProfile}
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Save Changes
                </Button>
              </div>
            </div>
          )}

          {activeSection === "appearance" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold text-zinc-100 mb-1">Appearance</h3>
                <p className="text-sm text-zinc-400">Customize how Algorithm looks</p>
              </div>

              <Card className="bg-zinc-900/50 border-zinc-800/80 p-6 space-y-5">
                <div>
                  <h4 className="text-sm font-medium text-zinc-300 mb-3">Theme</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <button className="flex items-center gap-3 p-4 rounded-xl bg-zinc-800 border-2 border-violet-500 text-zinc-100">
                      <Moon className="h-5 w-5" />
                      <div className="text-left">
                        <p className="font-medium">Dark</p>
                        <p className="text-xs text-zinc-400">Default theme</p>
                      </div>
                    </button>
                    <button className="flex items-center gap-3 p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 text-zinc-400 hover:border-zinc-700">
                      <Sun className="h-5 w-5" />
                      <div className="text-left">
                        <p className="font-medium">Light</p>
                        <p className="text-xs text-zinc-500">Coming soon</p>
                      </div>
                      <Badge className="ml-auto bg-zinc-800 text-zinc-400 border-zinc-700 text-xs">
                        Soon
                      </Badge>
                    </button>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {activeSection === "security" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold text-zinc-100 mb-1">Security</h3>
                <p className="text-sm text-zinc-400">Manage your password and security settings</p>
              </div>

              <Card className="bg-zinc-900/50 border-zinc-800/80 p-6 space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-300">Current Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                    <Input
                      type="password"
                      placeholder="Enter current password"
                      className="pl-10 bg-zinc-950 border-zinc-800 focus-visible:ring-violet-500/50"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-300">New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                    <Input
                      type="password"
                      placeholder="Enter new password"
                      className="pl-10 bg-zinc-950 border-zinc-800 focus-visible:ring-violet-500/50"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-300">Confirm New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                    <Input
                      type="password"
                      placeholder="Confirm new password"
                      className="pl-10 bg-zinc-950 border-zinc-800 focus-visible:ring-violet-500/50"
                    />
                  </div>
                </div>
              </Card>

              <div className="flex justify-end">
                <Button className="bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25">
                  Update Password
                </Button>
              </div>
            </div>
          )}

          {activeSection === "notifications" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold text-zinc-100 mb-1">Notifications</h3>
                <p className="text-sm text-zinc-400">Choose what you want to be notified about</p>
              </div>

              <Card className="bg-zinc-900/50 border-zinc-800/80 p-6 space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-zinc-200">Email notifications</p>
                    <p className="text-xs text-zinc-500">Receive important updates via email</p>
                  </div>
                  <button 
                    onClick={() => setNotificationsEmail(!notificationsEmail)}
                    className={`h-6 w-11 rounded-full relative transition-colors ${
                      notificationsEmail ? "bg-violet-600" : "bg-zinc-700"
                    }`}
                  >
                    <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                      notificationsEmail ? "right-1" : "left-1"
                    }`} />
                  </button>
                </div>

                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-zinc-200">Product updates</p>
                    <p className="text-xs text-zinc-500">New features and improvements</p>
                  </div>
                  <button 
                    onClick={() => setNotificationsUpdates(!notificationsUpdates)}
                    className={`h-6 w-11 rounded-full relative transition-colors ${
                      notificationsUpdates ? "bg-violet-600" : "bg-zinc-700"
                    }`}
                  >
                    <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                      notificationsUpdates ? "right-1" : "left-1"
                    }`} />
                  </button>
                </div>

                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-zinc-200">Marketing emails</p>
                    <p className="text-xs text-zinc-500">Tips, tutorials, and promotions</p>
                  </div>
                  <button 
                    onClick={() => setNotificationsMarketing(!notificationsMarketing)}
                    className={`h-6 w-11 rounded-full relative transition-colors ${
                      notificationsMarketing ? "bg-violet-600" : "bg-zinc-700"
                    }`}
                  >
                    <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                      notificationsMarketing ? "right-1" : "left-1"
                    }`} />
                  </button>
                </div>
              </Card>

              <div className="flex justify-end">
                <Button 
                  className="bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25"
                  onClick={handleSaveNotifications}
                  disabled={isSaving}
                >
                  {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Preferences
                </Button>
              </div>
            </div>
          )}

          {activeSection === "usage" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold text-zinc-100 mb-1">Usage & Billing</h3>
                <p className="text-sm text-zinc-400">Monitor your usage and manage billing</p>
              </div>

              <Card className="bg-zinc-900/50 border-zinc-800/80 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-sm text-zinc-400">Current Plan</p>
                    <p className="text-lg font-semibold text-zinc-100 capitalize">{usage?.plan_id || "Free"} Tier</p>
                  </div>
                  <Button className="bg-gradient-to-r from-violet-600 to-purple-600 text-white">
                    Upgrade Plan
                  </Button>
                </div>

                <div className="space-y-4 pt-4 border-t border-zinc-800">
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-zinc-400">Monthly Spend</span>
                      <span className="text-zinc-200">
                        ${usage?.current_spend?.toFixed(2) || "0.00"} / ${usage?.monthly_limit?.toFixed(2) || "10.00"}
                      </span>
                    </div>
                    <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-violet-500 to-purple-500 rounded-full transition-all"
                        style={{ width: `${Math.min(100, ((usage?.current_spend || 0) / (usage?.monthly_limit || 10)) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-zinc-400">Agents</span>
                      <span className="text-zinc-200">{stats?.agents.total || 0} total ({stats?.agents.deployed || 0} deployed)</span>
                    </div>
                    <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-violet-500 to-purple-500 rounded-full"
                        style={{ width: `${Math.min(100, ((stats?.agents.total || 0) / 10) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-zinc-400">Executions This Month</span>
                      <span className="text-zinc-200">{stats?.executions || 0}</span>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {activeSection === "data" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold text-zinc-100 mb-1">Data & Export</h3>
                <p className="text-sm text-zinc-400">Export or delete your data</p>
              </div>

              <Card className="bg-zinc-900/50 border-zinc-800/80 p-6 space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-zinc-200">Export All Data</p>
                    <p className="text-xs text-zinc-500">Download all your agents and configurations</p>
                  </div>
                  <Button variant="outline" size="sm" className="border-zinc-700 text-zinc-300">
                    Export
                  </Button>
                </div>
                <div className="flex items-center justify-between py-2 border-t border-zinc-800">
                  <div>
                    <p className="text-sm font-medium text-red-400">Delete Account</p>
                    <p className="text-xs text-zinc-500">Permanently delete your account and all data</p>
                  </div>
                  <Button variant="outline" size="sm" className="border-red-500/30 text-red-400 hover:bg-red-500/10">
                    Delete
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
