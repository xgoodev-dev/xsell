import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as ExpoLinking from 'expo-linking';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/ui';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import { colors } from '@/theme';

type Mode = 'login' | 'signup';

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const submit = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!supabase) { setIsError(true); setMessage('Supabase is not configured in this app build.'); return; }
    if (!cleanEmail || !cleanEmail.includes('@')) { setIsError(true); setMessage('Enter a valid email address.'); return; }
    if (password.length < 8) { setIsError(true); setMessage('Use a password with at least 8 characters.'); return; }
    if (mode === 'signup' && password !== confirmPassword) { setIsError(true); setMessage('The passwords do not match.'); return; }

    setBusy(true); setMessage(''); setIsError(false);
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      setBusy(false);
      if (error) { setIsError(true); setMessage(error.message); return; }
      router.replace('/connected-accounts');
      return;
    }

    const { data, error } = await supabase.auth.signUp({ email: cleanEmail, password, options: { emailRedirectTo: ExpoLinking.createURL('/auth/callback') } });
    setBusy(false);
    if (error) { setIsError(true); setMessage(error.message); return; }
    if (data.session) {
      router.replace('/connected-accounts');
      return;
    }
    setMessage('Your account was created. This Supabase project requires email confirmation before you can sign in. Check the project’s email delivery setup, or disable Confirm email while testing.');
  };

  return <SafeAreaView style={s.safe} edges={['top']}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Pressable onPress={() => router.back()} style={s.back} accessibilityRole="button" accessibilityLabel="Go back"><Feather name="arrow-left" size={20} color={colors.brown}/></Pressable>
    <View style={s.brand}><View style={s.brandIcon}><Text style={s.brandX}>X</Text></View><Text style={s.brandName}>XSell <Text style={s.brandBy}>by XGoo</Text></Text><Text style={s.tagline}>Your Social Selling Assistant</Text></View>
    <Card style={s.card}>
      <Text style={s.title}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</Text>
      <Text style={s.subtitle}>{mode === 'login' ? 'Sign in to manage your business channels.' : 'Set up your XSell account to get started.'}</Text>
      <View style={s.segment}><Pressable onPress={() => { setMode('login'); setMessage(''); }} style={[s.segmentItem,mode==='login'&&s.segmentActive]}><Text style={[s.segmentText,mode==='login'&&s.segmentTextActive]}>Log in</Text></Pressable><Pressable onPress={() => { setMode('signup'); setMessage(''); }} style={[s.segmentItem,mode==='signup'&&s.segmentActive]}><Text style={[s.segmentText,mode==='signup'&&s.segmentTextActive]}>Sign up</Text></Pressable></View>
      <Text style={s.label}>EMAIL ADDRESS</Text>
      <TextInput value={email} onChangeText={setEmail} style={s.input} placeholder="you@business.com" placeholderTextColor="#9B8D86" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="next"/>
      <Text style={s.label}>PASSWORD</Text>
      <TextInput value={password} onChangeText={setPassword} style={s.input} placeholder="At least 8 characters" placeholderTextColor="#9B8D86" secureTextEntry autoCapitalize="none" autoComplete={mode==='login'?'current-password':'new-password'} textContentType={mode==='login'?'password':'newPassword'} returnKeyType={mode==='signup'?'next':'done'} onSubmitEditing={mode==='login'?submit:undefined}/>
      {mode==='signup'&&<><Text style={s.label}>CONFIRM PASSWORD</Text><TextInput value={confirmPassword} onChangeText={setConfirmPassword} style={s.input} placeholder="Re-enter your password" placeholderTextColor="#9B8D86" secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="done" onSubmitEditing={submit}/></>}
      {!!message&&<View style={[s.message,isError&&s.errorMessage]}><Feather name={isError?'alert-circle':'info'} size={15} color={isError?'#B4472D':colors.burnt}/><Text style={[s.messageText,isError&&s.errorText]}>{message}</Text></View>}
      <Pressable onPress={submit} disabled={busy||!isSupabaseConfigured} style={[s.button,(busy||!isSupabaseConfigured)&&s.disabled]} accessibilityRole="button"><Text style={s.buttonText}>{busy?'Please wait…':mode==='login'?'Log in':'Create account'}</Text>{busy?<ActivityIndicator size="small" color="#fff"/>:<Feather name="arrow-right" size={16} color="#fff"/>}</Pressable>
      {!isSupabaseConfigured&&<Text style={s.configHint}>Supabase connection details are missing from this build.</Text>}
    </Card>
    <Text style={s.foot}>Your password is handled securely by Supabase and is never shared with Meta.</Text>
  </ScrollView></SafeAreaView>;
}

const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.warm},content:{flexGrow:1,paddingHorizontal:20,paddingTop:10,paddingBottom:30},back:{width:38,height:38,alignItems:'center',justifyContent:'center',marginBottom:6},brand:{alignItems:'center',marginBottom:22},brandIcon:{width:48,height:48,borderRadius:16,backgroundColor:colors.orange,alignItems:'center',justifyContent:'center'},brandX:{fontSize:33,fontWeight:'900',color:'#fff',fontStyle:'italic'},brandName:{fontSize:22,fontWeight:'900',color:colors.brown,marginTop:8},brandBy:{fontSize:12,fontWeight:'700'},tagline:{fontSize:10,color:colors.muted,marginTop:3},card:{padding:18},title:{fontSize:20,fontWeight:'900',color:colors.brown},subtitle:{fontSize:11,lineHeight:16,color:colors.muted,marginTop:5},segment:{flexDirection:'row',padding:4,borderRadius:13,backgroundColor:'#F4F1EF',marginTop:18,marginBottom:17},segmentItem:{flex:1,height:36,alignItems:'center',justifyContent:'center',borderRadius:10},segmentActive:{backgroundColor:'#fff'},segmentText:{fontSize:11,fontWeight:'700',color:colors.muted},segmentTextActive:{color:colors.brown},label:{fontSize:9,fontWeight:'800',letterSpacing:1,color:colors.muted,marginBottom:6},input:{height:46,borderWidth:1,borderColor:'#E9DED8',borderRadius:12,backgroundColor:'#fff',paddingHorizontal:12,fontSize:12,color:colors.brown,marginBottom:14},button:{height:46,borderRadius:13,backgroundColor:colors.orange,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,marginTop:2},buttonText:{fontSize:12,fontWeight:'800',color:'#fff'},disabled:{opacity:.5},message:{flexDirection:'row',gap:8,padding:10,backgroundColor:'#FFF4EA',borderRadius:11,marginBottom:12,alignItems:'flex-start'},errorMessage:{backgroundColor:'#FFF0ED'},messageText:{fontSize:10,lineHeight:15,color:colors.burnt,flex:1},errorText:{color:'#A23D27'},configHint:{fontSize:10,color:colors.muted,textAlign:'center',marginTop:9},foot:{fontSize:10,color:colors.muted,textAlign:'center',lineHeight:15,marginHorizontal:20,marginTop:14}});
