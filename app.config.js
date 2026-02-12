require('dotenv').config();

module.exports = {
  expo: {
    name: 'freshin10-delivery',
    main: './App.js',
    slug: 'freshin10-delivery',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './app/assets/images/icon.png',
    scheme: 'freshin10delivery',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    ios: {
      supportsTablet: true,
    },
    android: {
      adaptiveIcon: {
        backgroundColor: '#E6F4FE',
        foregroundImage: './app/assets/images/android-icon-foreground.png',
        backgroundImage: './app/assets/images/android-icon-background.png',
        monochromeImage: './app/assets/images/android-icon-monochrome.png',
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
    },
    web: {
      output: 'single',
      favicon: './app/assets/images/favicon.png',
    },
    plugins: [
      [
        'expo-splash-screen',
        {
          image: './app/assets/images/splash-icon.png',
          imageWidth: 200,
          resizeMode: 'contain',
          backgroundColor: '#ffffff',
          dark: {
            backgroundColor: '#000000',
          },
        },
      ],
      'expo-font',
      'expo-web-browser',
    ],
    experiments: {
      reactCompiler: true,
    },
    extra: {
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    },
  },
};
