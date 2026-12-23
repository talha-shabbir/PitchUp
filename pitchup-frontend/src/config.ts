import Constants from 'expo-constants';

// In development the phone loads the app from your computer (Expo's "hostUri",
// e.g. 192.168.18.48:8081), so the backend is on that same computer at port 3000.
// This keeps working when your Wi-Fi IP changes, with no edits needed.
const devHost = Constants.expoConfig?.hostUri?.split(':')[0];

export const API_URL = devHost ? `http://${devHost}:3000` : 'http://localhost:3000';

/** Full address of a profile picture; the API only sends its file name. */
export const photoUrl = (fileName: string) => `${API_URL}/uploads/${fileName}`;
