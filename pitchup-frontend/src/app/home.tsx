import { View, Text } from 'react-native';

export default function Home() {
  console.log('Home screen rendered!');
  return (
    <View style={{ flex: 1, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: 'black', fontSize: 24 }}>Welcome — you're logged in!</Text>
    </View>
  );
}