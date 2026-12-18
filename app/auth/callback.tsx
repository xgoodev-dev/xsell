import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/ui';
import { supabase } from '@/services/supabase';
import { colors } from '@/theme';

export default function AuthCallbackScreen() {
  const [message, setMessage] = useState('Verifying your sign-in link…');
  const handled = useRef(new Set<string>());

  useEffect(() => {
    const acceptLink = async (rawUrl: string | null | undefined) => {
      if (!rawUrl || handled.current.has(rawUrl)) return;
      handled.current.add(rawUrl);
      if (!supabase) { setMessage('XSell sign-in is not configured.'); return; }

      try {
        const url = new URL(rawUrl);
        const query = url.searchParams;
        const fragment = new URLSearchParams(url.hash.replace(/^#/, ''));
        const error = query.get('error_description') ?? fragment.get('error_description');
        if (error) { setMessage('This sign-in link expired or was already used. Return and request a new link.'); return; }

        const accessToken = fragment.get('access_token') ?? query.get('access_token');
        const refreshToken = fragment.get('refresh_token') ?? query.get('refresh_token');
        let authError: { message: string } | null = null;
        if (accessToken && refreshToken) {
          const result = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          authError = result.error;
        } else if (query.get('code')) {
          const result = await supabase.auth.exchangeCodeForSession(query.get('code')!);
          authError = result.error;
        } else {
          const tokenHash = query.get('token_hash') ?? fragment.get('token_hash');
          if (tokenHash) {
            const result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
            authError = result.error;
          } else { setMessage('The sign-in link did not include a session. Request a new link from XSell.'); return; }
        }

        if (authError) { setMessage('This sign-in link expired or was already used. Return and request a new link.'); return; }
        setMessage('You’re signed in. Returning to XSell…');
        setTimeout(() => router.replace('/connected-accounts'), 300);
      } catch {
        setMessage('Could not verify this link. Return to XSell and request a new one.');
      }
    };

    const subscription = Linking.addEventListener('url', ({ url }) => { void acceptLink(url); });
    void Linking.getInitialURL().then(acceptLink);
    return () => subscription.remove();
  }, []);

  const success = message.startsWith('You’re signed in');
  return <SafeAreaView style={s.safe}><View style={s.content}><Card style={s.card}><View style={s.icon}>{success ? <Feather name="check" size={25} color="#25885D"/> : message.startsWith('Could not') || message.startsWith('This sign-in') ? <Feather name="alert-circle" size={25} color={colors.orange}/> : <ActivityIndicator color={colors.orange}/>}</View><Text style={s.title}>{success?'Signed in':message.startsWith('Could not') || message.startsWith('This sign-in')?'Sign-in link issue':'Signing you in'}</Text><Text style={s.body}>{message}</Text></Card></View></SafeAreaView>;
}

const s = StyleSheet.create({ safe:{flex:1,backgroundColor:colors.warm},content:{flex:1,justifyContent:'center',padding:24},card:{padding:24,alignItems:'center'},icon:{width:54,height:54,borderRadius:18,backgroundColor:'#FFF0E8',alignItems:'center',justifyContent:'center',marginBottom:15},title:{fontSize:17,fontWeight:'900',color:colors.brown,textAlign:'center'},body:{fontSize:12,lineHeight:18,color:colors.muted,textAlign:'center',marginTop:8} });
