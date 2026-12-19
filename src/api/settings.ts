import { authApi } from './auth';
import { notificationsApi } from './notifications';

/** Settings screen services (profile + notification preferences). */
export const settingsApi = {
  profile: authApi.me,
  updateProfile: authApi.updateProfile,
  changePassword: authApi.changePassword,
  notificationPrefs: notificationsApi.getPrefs,
  updateNotificationPrefs: notificationsApi.updatePrefs,
};
