import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';
import { generateFingerprint } from '@/lib/fingerprint';

const AuthContext = createContext();

// Session flag holding the id of an account already turned away as a duplicate,
// so a repeated bounce goes to a plain login page instead of looping.
const DUPLICATE_FLAG = 'flashflow_duplicate_account';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [ban, setBan] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState(null); // Contains only { id, public_settings }
  const duplicateCheckRef = useRef(false);

  useEffect(() => {
    checkAppState();
  }, []);

  // Live ban subscription: when a Ban record is created or deleted for the
  // current user (e.g. an admin bans them, or auto-moderation suspends them),
  // update the ban state in real time so the banned screen appears or clears
  // without needing a page refresh.
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    const unsubscribe = base44.entities.Ban.subscribe((event) => {
      const rec = event.data || {};
      if (rec.user_id !== user.id) return;
      if (event.type === "create") {
        setBan(rec);
      } else if (event.type === "delete") {
        setBan(null);
      } else if (event.type === "update") {
        setBan(rec);
      }
    });
    return unsubscribe;
  }, [isAuthenticated, user?.id]);

  const checkAppState = async () => {
    try {
      setIsLoadingPublicSettings(true);
      setAuthError(null);
      
      try {
        const publicSettings = await base44.app.getPublicSettings();
        setAppPublicSettings(publicSettings);
        
        // If we got the app public settings successfully, check if user is authenticated
        if (appParams.token) {
          await checkUserAuth();
        } else {
          setIsLoadingAuth(false);
          setIsAuthenticated(false);
          setAuthChecked(true);
        }
        setIsLoadingPublicSettings(false);
      } catch (appError) {
        console.error('App state check failed:', appError);
        
        // Handle app-level errors
        if (appError.status === 403 && appError.data?.extra_data?.reason) {
          const reason = appError.data.extra_data.reason;
          if (reason === 'auth_required') {
            setAuthError({
              type: 'auth_required',
              message: 'Authentication required'
            });
          } else if (reason === 'user_not_registered') {
            setAuthError({
              type: 'user_not_registered',
              message: 'User not registered for this app'
            });
          } else {
            setAuthError({
              type: reason,
              message: appError.message
            });
          }
        } else {
          setAuthError({
            type: 'unknown',
            message: appError.message || 'Failed to load app'
          });
        }
        setIsLoadingPublicSettings(false);
        setIsLoadingAuth(false);
      }
    } catch (error) {
      console.error('Unexpected error:', error);
      setAuthError({
        type: 'unknown',
        message: error.message || 'An unexpected error occurred'
      });
      setIsLoadingPublicSettings(false);
      setIsLoadingAuth(false);
    }
  };

  const checkUserAuth = async () => {
    try {
      // Now check if the user is authenticated
      setIsLoadingAuth(true);
      const currentUser = await base44.auth.me();

      // Duplicate-account guard: Base44 runs the Google flow outside the app, so
      // the same email can end up with a second account. Turn it away before the
      // signed-in app renders and send them back to their original method.
      if (!duplicateCheckRef.current) {
        duplicateCheckRef.current = true;
        let duplicate = null;
        try {
          const res = await base44.functions.invoke('detectDuplicateAccount', {});
          duplicate = res?.data || null;
        } catch {
          /* a failed check must never keep someone out of their account */
        }
        if (duplicate?.duplicate && !duplicate.is_original) {
          let alreadyBounced = false;
          try {
            alreadyBounced = sessionStorage.getItem(DUPLICATE_FLAG) === currentUser.id;
            sessionStorage.setItem(DUPLICATE_FLAG, currentUser.id);
          } catch {
            /* storage unavailable — the guard still applies */
          }
          setUser(null);
          setIsAuthenticated(false);
          setAuthChecked(true);
          base44.auth.logout(
            window.location.origin + (alreadyBounced ? '/login' : '/login?reason=duplicate_account')
          );
          return;
        }
      }

      setUser(currentUser);
      setIsAuthenticated(true);
      setAuthChecked(true);
      // Check whether the current user has been banned; a banned user is
      // blocked from the app on this and every subsequent load. Keep the app
      // in its loading state until this resolves so a banned user never sees
      // the app before being blocked.
      try {
        const banRecs = await base44.entities.Ban.filter({ user_id: currentUser.id });
        if (banRecs && banRecs.length) {
          setBan(banRecs[0]);
        } else {
          setBan(null);
          // Device-fingerprint ban-evasion check: compare this browser's
          // fingerprint against terminated accounts. If it matches, the
          // function bans this account; reload so the banned screen appears.
          // A check failure never blocks login.
          try {
            const fingerprintHash = await generateFingerprint();
            const res = await base44.functions.invoke("checkFingerprint", { fingerprint_hash: fingerprintHash });
            if (res?.data?.banned) {
              const freshBan = await base44.entities.Ban.filter({ user_id: currentUser.id });
              if (freshBan.length) setBan(freshBan[0]);
              return;
            }
          } catch {
            /* ignore — never block login on a fingerprint check failure */
          }
        }
      } catch {
        setBan(null);
      } finally {
        setIsLoadingAuth(false);
      }
    } catch (error) {
      console.error('User auth check failed:', error);
      setIsLoadingAuth(false);
      setIsAuthenticated(false);
      setAuthChecked(true);
      
      // If user auth fails, it might be an expired token
      if (error.status === 401 || error.status === 403) {
        setAuthError({
          type: 'auth_required',
          message: 'Authentication required'
        });
      }
    }
  };

  const logout = (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    setBan(null);
    
    if (shouldRedirect) {
      // Use the SDK's logout method which handles token cleanup and redirect
      base44.auth.logout(window.location.href);
    } else {
      // Just remove the token without redirect
      base44.auth.logout();
    }
  };

  const navigateToLogin = () => {
    // Use the SDK's redirectToLogin method
    base44.auth.redirectToLogin(window.location.href);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated, 
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      authChecked,
      ban,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};