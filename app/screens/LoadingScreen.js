import React, { useEffect } from 'react';
import { View, StyleSheet, Image, StatusBar, Dimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';

// Get screen width to size the card dynamically
const { width } = Dimensions.get('window');

export default function LoadingScreen() {
  const navigation = useNavigation();

  useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace('Login');
    }, 6000); // 6 seconds

    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      <View style={styles.card}>
        <Image
          source={require('D:/freshin10-delivery/app/assets/videos/loading.gif')}
          style={styles.gif}
          // 'cover' scales the image to fill the view completely
          resizeMode="cover" 
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: width *0.75, // 85% of screen width
    height: 300,         // Fixed height
    backgroundColor: '#fff',
    borderRadius: 20,
    // IMPORTANT: This clips the rectangular image to the rounded corners
    overflow: 'hidden',  
    justifyContent: 'center',
    alignItems: 'center',
    
    // Shadow styles
    shadowColor: "#ffffffff",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  gif: {
    width: '100%',
    height: '100%',
  },
});