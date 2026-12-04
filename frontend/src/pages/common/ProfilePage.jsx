import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserRound, Shield, CheckCircle2, LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import * as authService from '../../services/authService';
import { extractErrorMessage } from '../../services/api';
import { PasswordField } from '../../components/auth/AuthFormComponents';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
});

const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Must contain at least one letter')
      .regex(/\d/, 'Must contain at least one number'),
    confirmNewPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    message: 'New passwords do not match',
    path: ['confirmNewPassword'],
  });

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [profileMsg, setProfileMsg] = useState(null);
  const [profileErr, setProfileErr] = useState(null);
  const [pwdMsg, setPwdMsg] = useState(null);
  const [pwdErr, setPwdErr] = useState(null);

  const {
    register: regProfile,
    handleSubmit: handleProfileSubmit,
    formState: { errors: profileErrors, isSubmitting: savingProfile },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.fullName || '' },
  });

  const {
    register: regPwd,
    handleSubmit: handlePwdSubmit,
    reset: resetPwd,
    formState: { errors: pwdErrors, isSubmitting: savingPwd },
  } = useForm({
    resolver: zodResolver(passwordChangeSchema),
  });

  const onSaveProfile = async (values) => {
    setProfileMsg(null);
    setProfileErr(null);
    try {
      const updated = await authService.updateProfile(values);
      setUser(updated);
      setProfileMsg('Profile updated successfully.');
    } catch (err) {
      setProfileErr(extractErrorMessage(err));
    }
  };

  const onChangePassword = async (values) => {
    setPwdMsg(null);
    setPwdErr(null);
    try {
      await authService.changePassword(values);
      resetPwd();
      setPwdMsg('Password changed. Redirecting to login...');
      setTimeout(async () => {
        await logout();
        navigate(user?.role === 'DRIVER' ? '/driver/login' : '/passenger/login');
      }, 1200);
    } catch (err) {
      setPwdErr(extractErrorMessage(err));
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#0F172A]">Account Profile</h1>
        <p className="text-sm text-[#64748B] mt-1">Manage your personal details and security settings</p>
      </div>

      {/* Account Summary */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center">
            <UserRound className="w-5 h-5" />
          </div>
          <div>
            <p className="text-base font-semibold text-[#0F172A]">{user?.fullName}</p>
            <p className="text-xs text-[#64748B]">{user?.mobileNumber}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F1F5F9] text-sm">
          <div>
            <p className="text-xs text-[#64748B]">Account Role</p>
            <p className="font-medium text-[#0F172A]">{user?.role}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Mobile Verification Status</p>
            <p className="font-medium text-[#0F172A] inline-flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[#64748B]" />
              {user?.verificationStatus === 'MOBILE_VERIFIED' ? 'Mobile Verified' : 'Unverified'}
            </p>
          </div>
        </div>
      </div>

      {/* Edit Profile */}
      <form
        onSubmit={handleProfileSubmit(onSaveProfile)}
        className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#0F172A]">Edit Profile</h2>

        {profileMsg && (
          <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {profileMsg}
          </div>
        )}
        {profileErr && (
          <div className="text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {profileErr}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-[#0F172A] mb-1.5">Full Name</label>
          <input
            type="text"
            {...regProfile('fullName')}
            className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#1677FF] focus:outline-none"
          />
          {profileErrors.fullName && (
            <p className="mt-1 text-xs text-[#DC2626]">{profileErrors.fullName.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="px-5 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9] disabled:opacity-60 min-h-[44px]"
        >
          {savingProfile ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handlePwdSubmit(onChangePassword)}
        className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#0F172A]">Change Password</h2>

        {pwdMsg && (
          <div className="text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            {pwdMsg}
          </div>
        )}
        {pwdErr && (
          <div className="text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {pwdErr}
          </div>
        )}

        <PasswordField
          label="Current Password"
          registerProps={regPwd('currentPassword')}
          error={pwdErrors.currentPassword}
        />
        <PasswordField
          label="New Password"
          registerProps={regPwd('newPassword')}
          error={pwdErrors.newPassword}
        />
        <PasswordField
          label="Confirm New Password"
          registerProps={regPwd('confirmNewPassword')}
          error={pwdErrors.confirmNewPassword}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={savingPwd}
            className="px-5 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9] disabled:opacity-60 min-h-[44px]"
          >
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>

          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#DC2626] hover:bg-red-50 min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </form>
    </div>
  );
}
