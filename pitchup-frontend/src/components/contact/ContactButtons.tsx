import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Mail, MessageCircle, Phone, type LucideIcon } from 'lucide-react-native';
import { AppText, useToast } from '../ui';
import { call, openWhatsApp, type Contact } from '../../lib/contact';
import { colors, radius, spacing } from '../../theme';

/** The other captain's name, with WhatsApp and Call. */
export function ContactButtons({ contact, message }: { contact: Contact; message: string }) {
  const toast = useToast();
  const { phone, email } = contact;
  const open = (action: Promise<unknown>, app: string) => action.catch(() => toast.error(`Could not open ${app}`));

  return (
    <View>
      <AppText variant="overline" color={colors.textSubtle}>
        Opponent captain
      </AppText>
      <AppText variant="subheading" style={styles.name}>
        {contact.name}
      </AppText>
      <View style={styles.row}>
        {phone ? (
          <>
            <ContactButton icon={MessageCircle} label="WhatsApp" onPress={() => open(openWhatsApp(phone, message), 'WhatsApp')} />
            <ContactButton icon={Phone} label="Call" onPress={() => open(call(phone), 'the phone app')} />
          </>
        ) : email ? (
          // matches arranged before captains had to give a number
          <ContactButton icon={Mail} label="Email" onPress={() => open(Linking.openURL(`mailto:${email}`), 'your email app')} />
        ) : null}
      </View>
    </View>
  );
}

function ContactButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Icon size={15} color={colors.primary} />
      <AppText variant="label" color={colors.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  name: { marginTop: 2 },
  row: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
  },
  pressed: { opacity: 0.8 },
});
