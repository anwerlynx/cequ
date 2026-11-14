import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as Updates from 'expo-updates';
import { theme } from '../theme/theme';
import { AuthUser, authService } from '../services/authService';
import { CequLogo } from './CequLogo';
import {
  X,
  LogOut,
  LogIn,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react-native';

interface ProfileModalProps {
  visible: boolean;
  onClose: () => void;
  currentUser: AuthUser | null;
  onLoggedOut: () => void;
  onOpenAuth: () => void;
}

export function ProfileModal({
  visible,
  onClose,
  currentUser,
  onLoggedOut,
  onOpenAuth,
}: ProfileModalProps) {
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const update = await Updates.checkForUpdateAsync();
      if (update.isAvailable) {
        Alert.alert('تحديث هوائي متاح', 'تم العثور على تحديث هوائي جديد، جارٍ التحميل والتطبيق الآن...', [
          {
            text: 'تطبيق التحديث الآن',
            onPress: async () => {
              await Updates.fetchUpdateAsync();
              await Updates.reloadAsync();
            },
          },
        ]);
      } else {
        Alert.alert('أحدث إصدار', 'تطبيقك يعمل على أحدث إصدار هوائي بالفعل.');
      }
    } catch {
      Alert.alert('فحص التحديثات', 'أنت تستخدم أحدث إصدار متاح حالياً.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('تسجيل الخروج', 'هل أنت متأكد من رغبتك في تسجيل الخروج من حسابك؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'خروج',
        style: 'destructive',
        onPress: async () => {
          await authService.signOut();
          onLoggedOut();
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
            <Text style={styles.title}>حساب المستخدم</Text>
          </View>

          <View style={styles.content}>
            {/* Avatar & Info */}
            <View style={styles.avatarBox}>
              <View style={styles.avatarCircle}>
                <CequLogo size={28} color="#00bcff" />
              </View>
              <Text style={styles.userName}>
                {currentUser ? currentUser.fullName || 'مستخدم cequ' : 'زائر (وضع غير متصل)'}
              </Text>
              <Text style={styles.userEmail}>
                {currentUser ? currentUser.email : 'لم تقم بتسجيل الدخول بعد'}
              </Text>
            </View>

            {/* OTA Update Checker */}
            <TouchableOpacity
              onPress={handleCheckUpdate}
              disabled={checkingUpdate}
              style={styles.updateCheckBtn}
              activeOpacity={0.8}
            >
              {checkingUpdate ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <RefreshCw size={14} color={theme.colors.primary} />
              )}
              <Text style={styles.updateCheckText}>
                {checkingUpdate ? 'جارٍ فحص التحديثات...' : 'فحص التحديثات الهوائية (Check for Updates)'}
              </Text>
            </TouchableOpacity>

            {currentUser ? (
              <View style={styles.statusBox}>
                <View style={styles.statusRow}>
                  <ShieldCheck size={16} color={theme.colors.success} />
                  <Text style={styles.statusText}>الحساب متصل ومتزامن مع السحابة</Text>
                </View>

                <TouchableOpacity
                  onPress={handleSignOut}
                  style={styles.logoutBtn}
                  activeOpacity={0.8}
                >
                  <LogOut size={16} color={theme.colors.error} />
                  <Text style={styles.logoutBtnText}>تسجيل الخروج</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.guestBox}>
                <Text style={styles.guestDesc}>
                  سجل الدخول لحفظ جميع محاضراتك واختباراتك سحابياً ومزامنتها عبر جميع أجهزتك.
                </Text>

                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  style={styles.loginBtn}
                  activeOpacity={0.85}
                >
                  <LogIn size={16} color="#ffffff" />
                  <Text style={styles.loginBtnText}>تسجيل الدخول / إنشاء حساب</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    padding: theme.spacing.screenPx,
  },
  sheetContainer: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xxl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.cardPadding,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  title: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  content: {
    padding: theme.spacing.cardPadding,
    gap: theme.spacing.cardGap,
  },
  avatarBox: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  userName: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 2,
  },
  userEmail: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
  },
  updateCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.cardElevated,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 8,
  },
  updateCheckText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  statusBox: {
    gap: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  statusText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.success,
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.errorBg,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.errorBorder,
    gap: 8,
  },
  logoutBtnText: {
    color: '#fda4af',
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
  guestBox: {
    gap: 12,
  },
  guestDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  loginBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
});
