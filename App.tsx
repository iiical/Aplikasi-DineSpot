/**
 * DineSpot React Native App
 * @format
 */

import React from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DineSpotProvider } from './src/context/DineSpotContext';
import { PelangganNavigator } from './src/screens/pelanggan/PelangganNavigator';

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <DineSpotProvider>
        <PelangganNavigator />
      </DineSpotProvider>
    </SafeAreaProvider>
  );
}

export default App;
