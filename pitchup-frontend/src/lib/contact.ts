import { Linking } from 'react-native';
import { placeName, type Place } from './location';

export interface Contact {
  name: string;
  /** with the country code, e.g. "+923001234567" */
  phone: string | null;
  email: string | null;
}

export const call = (phone: string) => Linking.openURL(`tel:${phone}`);

/** Opens a WhatsApp chat with the message typed in, ready to edit and send. */
export const openWhatsApp = (phone: string, message: string) =>
  Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`);

interface Side {
  captain: string;
  team: string;
}

/** The first message to the other captain: who I am, which match, and a question to answer. */
export const matchMessage = (me: Side, opponent: Side, match: { dateTime: string; place: Place }) =>
  `Assalam o Alaikum ${opponent.captain}!
This is ${me.captain}, captain of ${me.team}.

Our match on PitchUp:
🏏 ${me.team} vs ${opponent.team}
📅 ${match.dateTime.replace(' · ', ' at ')}
📍 ${placeName(match.place)}

Is everything set from your side?`;
