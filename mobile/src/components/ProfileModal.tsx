import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { colors } from '../theme/colors';
import { AuthUser, authService } from '../services/authService';
import { CequLogo } from './CequLogo';
import {
  X,
  LogOut,
  LogIn,
  User,
  Mail,
  ShieldCheck,
  Sparkles,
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
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={colors.textMuted} />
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

            {currentUser ? (
              <View style={styles.statusBox}>
                <View style={styles.statusRow}>
                  <ShieldCheck size={16} color="#10b981" />
                  <Text style={styles.statusText}>الحساب متصل ومتزامن مع Supabase</Text>
                </View>

                <TouchableOpacity onPress={handleSignOut} style={styles.logoutBtn}>
                  <LogOut size={18} color="#ef4444" />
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
                >
                  <LogIn size={18} color="#ffffff" />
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
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    paddingBottom: 34,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#27272a',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  content: {
    padding: 20,
    alignItems: 'center',
  },
  avatarBox: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#141418',
    borderWidth: 1.5,
    borderColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  userName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 12,
    color: colors.textMuted,
  },
  statusBox: {
    width: '100%',
    gap: 14,
  },
  statusRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    padding: 10,
    borderRadius: 10,
    gap: 8,
  },
  statusText: {
    fontSize: 12,
    color: '#34d399',
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  logoutBtnText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '700',
  },
  guestBox: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
  },
  guestDesc: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  loginBtn: {
    width: '100%',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4f46e5',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  loginBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
