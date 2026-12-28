import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Phone, Save } from 'lucide-react-native';
import { Button, Input, Sheet } from '../ui';
import { ApiError } from '../../api/client';
import { updateMyProfile } from '../../api/user';

interface PhoneContextValue {
  /** Asks for my number and saves it. False when I close the box instead. */
  askForPhone: () => Promise<boolean>;
  /** Runs an action captains need a number for; if it is missing, asks and tries again.
   *  False when I didn't give one. Other errors are thrown as usual. */
  withPhone: (action: () => Promise<unknown>) => Promise<boolean>;
}

const PhoneContext = createContext<PhoneContextValue | null>(null);

// iPhones can't open a box while another one is still closing
const boxClosed = () => new Promise((resolve) => setTimeout(resolve, 400));

/** Shows one "add your number" box for the whole app; screens open it with usePhone. */
export function PhoneProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const resolver = useRef<((saved: boolean) => void) | null>(null);

  const finish = async (saved: boolean) => {
    const resolve = resolver.current;
    resolver.current = null; // a quick second tap does nothing
    setVisible(false);
    await boxClosed();
    resolve?.(saved);
  };

  const save = async () => {
    if (!phone.trim()) {
      setError('Enter your phone number');
      return;
    }
    setSaving(true);
    try {
      await updateMyProfile({ phone: phone.trim() });
      void finish(true);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const value = useMemo<PhoneContextValue>(() => {
    const askForPhone = async () => {
      await boxClosed();
      resolver.current?.(false);
      return new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setPhone('');
        setError(null);
        setVisible(true);
      });
    };
    const withPhone = async (action: () => Promise<unknown>) => {
      try {
        await action();
      } catch (e) {
        if (!(e instanceof ApiError && e.code === 'PHONE_REQUIRED')) throw e;
        if (!(await askForPhone())) return false;
        await action();
      }
      return true;
    };
    return { askForPhone, withPhone };
  }, []);

  return (
    <PhoneContext.Provider value={value}>
      {children}
      <Sheet
        visible={visible}
        title="Add your phone number"
        message="The other captain needs it to arrange the match. Only they can see it, and only once a challenge is accepted."
        onClose={() => {
          if (!saving) void finish(false);
        }}
      >
        <Input
          label="Phone number"
          icon={Phone}
          value={phone}
          onChangeText={(v) => {
            setPhone(v);
            setError(null);
          }}
          placeholder="0300 1234567"
          keyboardType="phone-pad"
          error={error}
          hint="Use your WhatsApp number if you have one. You only enter it once."
        />
        <Button title="Save and continue" icon={Save} onPress={save} loading={saving} />
      </Sheet>
    </PhoneContext.Provider>
  );
}

export function usePhone() {
  const value = useContext(PhoneContext);
  if (!value) throw new Error('usePhone must be used inside PhoneProvider');
  return value;
}
