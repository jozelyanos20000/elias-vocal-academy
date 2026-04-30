import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type UserTier = 'regular' | 'premium';
export type AppRole = 'admin' | 'moderator' | 'user';

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  has_purchased: boolean;
  purchase_date: string | null;
  tier: UserTier;
  created_at: string;
  updated_at: string;
}

interface Device {
  id: string;
  device_name: string;
  device_fingerprint: string;
  last_used_at: string;
  created_at: string;
  is_current: boolean;
}

type DeviceStatus = 'pending' | 'allowed' | 'blocked' | 'error' | 'idle';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  // Role-based access control
  isAdmin: boolean;
  hasRole: (role: AppRole) => Promise<boolean>;
  // Device management
  deviceStatus: DeviceStatus;
  userDevices: Device[];
  currentFingerprint: string | null;
  setCurrentFingerprint: (fingerprint: string | null) => void;
  registerDevice: (fingerprint: string, deviceName: string) => Promise<{ allowed: boolean; message?: string }>;
  removeDevice: (deviceId: string) => Promise<void>;
  resetDeviceStatus: () => void;
  fetchDevices: () => Promise<void>;
  isLoadingDevices: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Role state
  const [isAdmin, setIsAdmin] = useState(false);

  // Device state
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus>('idle');
  const [userDevices, setUserDevices] = useState<Device[]>([]);
  const [currentFingerprint, setCurrentFingerprint] = useState<string | null>(null);
  const [isLoadingDevices, setIsLoadingDevices] = useState(false);

  // Check if user has a specific role
  const hasRole = async (role: AppRole): Promise<boolean> => {
    if (!user) return false;
    
    try {
      const { data, error } = await supabase.rpc('has_role', {
        _user_id: user.id,
        _role: role
      });
      
      return !error && data === true;
    } catch (err) {
      console.error('Error checking role:', err);
      return false;
    }
  };

  // Check admin status when user changes
  useEffect(() => {
    const checkAdminStatus = async () => {
      if (user) {
        const isUserAdmin = await hasRole('admin');
        setIsAdmin(isUserAdmin);
      } else {
        setIsAdmin(false);
      }
    };
    
    checkAdminStatus();
  }, [user?.id]);

  const fetchDevices = async () => {
    if (!session) return;
    
    setIsLoadingDevices(true);
    try {
      const { data, error } = await supabase.functions.invoke('get-devices');
      
      if (error) {
        console.error('Error fetching devices:', error);
        return;
      }
      
      setUserDevices(data.devices || []);
    } catch (err) {
      console.error('Unexpected error fetching devices:', err);
    } finally {
      setIsLoadingDevices(false);
    }
  };

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) {
      console.error("Error fetching profile:", error);
      return null;
    }

    return data as Profile;
  };

  const refreshProfile = async () => {
    if (user) {
      const profileData = await fetchProfile(user.id);
      setProfile(profileData);
    }
  };

  const registerDevice = async (fingerprint: string, deviceName: string): Promise<{ allowed: boolean; message?: string }> => {
    setDeviceStatus('pending');
    
    try {
      const { data, error } = await supabase.functions.invoke('register-device', {
        body: { fingerprint, deviceName }
      });

      if (error) {
        console.error('Device registration error:', error);
        setDeviceStatus('error');
        return { allowed: false, message: 'فشل في تسجيل الجهاز. يرجى المحاولة مرة أخرى.' };
      }

      if (data.allowed) {
        setDeviceStatus('allowed');
        setUserDevices(data.devices || []);
        setCurrentFingerprint(fingerprint);
        return { allowed: true };
      } else {
        setDeviceStatus('blocked');
        setUserDevices(data.devices || []);
        return { allowed: false, message: data.message };
      }
    } catch (err) {
      console.error('Unexpected device registration error:', err);
      setDeviceStatus('error');
      return { allowed: false, message: 'حدث خطأ غير متوقع.' };
    }
  };

  const removeDevice = async (deviceId: string): Promise<void> => {
    try {
      const { data, error } = await supabase.functions.invoke('remove-device', {
        body: { deviceId }
      });

      if (error) {
        console.error('Device removal error:', error);
        throw new Error('فشل في إزالة الجهاز');
      }

      if (data.success) {
        setUserDevices(data.devices || []);
        
        // If device limit was blocked, allow retry
        if (deviceStatus === 'blocked') {
          setDeviceStatus('idle');
        }
      }
    } catch (err) {
      console.error('Unexpected device removal error:', err);
      throw err;
    }
  };

  const resetDeviceStatus = () => {
    setDeviceStatus('idle');
    setUserDevices([]);
    setCurrentFingerprint(null);
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);

        // Defer profile fetching to avoid deadlock
        if (session?.user) {
          setTimeout(() => {
            fetchProfile(session.user.id).then(setProfile);
          }, 0);
        } else {
          setProfile(null);
        }

        if (event === "INITIAL_SESSION") {
          setIsLoading(false);
        }
        
        // Reset device status on sign out
        if (event === "SIGNED_OUT") {
          resetDeviceStatus();
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchProfile(session.user.id).then(setProfile);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error: error as Error | null };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
        },
      },
    });
    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    resetDeviceStatus();
  };

  const value: AuthContextType = {
    user,
    session,
    profile,
    isLoading,
    isAuthenticated: !!session,
    signIn,
    signUp,
    signOut,
    refreshProfile,
    // Role-based access control
    isAdmin,
    hasRole,
    // Device management
    deviceStatus,
    userDevices,
    currentFingerprint,
    setCurrentFingerprint,
    registerDevice,
    removeDevice,
    resetDeviceStatus,
    fetchDevices,
    isLoadingDevices,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
