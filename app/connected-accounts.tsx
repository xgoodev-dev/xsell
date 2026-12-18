import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Card } from '@/components/ui';
import { colors } from '@/theme';
import { checkSupabaseConnection, isSupabaseConfigured, supabase } from '@/services/supabase';

type Account = { id: string; provider: string; display_name: string; username: string | null; status: string; last_synced_at: string | null };

const channels = [
  { id: 'instagram', name: 'Instagram', kind: 'Business or Creator account', icon: 'instagram', tint: '#C13584', detail: 'Connect your Instagram professional account using Meta sign-in.' },
  { id: 'facebook', name: 'Facebook', kind: 'Pages and Messenger', icon: 'facebook', tint: '#1877F2', detail: 'Facebook Page connection will be available after Meta Business onboarding is configured.' },
  { id: 'whatsapp', name: 'WhatsApp Business', kind: 'Business Platform', icon: 'message-circle', tint: '#20A464', detail: 'WhatsApp Cloud API setup will be available after Meta Embedded Signup is configured.' },
];

export default function ConnectedAccountsScreen() {
  const [projectReachable, setProjectReachable] = useState<boolean | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const loadBusiness = useCallback(async () => {
    if (!supabase) return;
    const { data: { session } } = await supabase.auth.getSession();
    setUserEmail(session?.user.email ?? null);
    if (!session) { setBusinessId(null); setAccounts([]); return; }
    const { data, error } = await supabase.from('business_members').select('business_id, businesses(name)').eq('user_id', session.user.id).limit(1).maybeSingle();
    if (error) { setNotice('Could not load your business. Confirm the Supabase migration is deployed, then try again.'); return; }
    if (data?.business_id) {
      setBusinessId(data.business_id);
      const relation = data.businesses as unknown as { name?: string } | null;
      if (relation?.name) setBusinessName(relation.name);
      const { data: linked, error: linkedError } = await supabase.from('social_accounts').select('id, provider, display_name, username, status, last_synced_at').eq('business_id', data.business_id);
      if (linkedError) setNotice('Your business is ready, but connected account status could not be loaded.');
      else setAccounts((linked ?? []) as Account[]);
    } else setBusinessId(null);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    checkSupabaseConnection().then(setProjectReachable);
    void loadBusiness();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email ?? null);
      if (session) setTimeout(() => void loadBusiness(), 0);
      else { setBusinessId(null); setAccounts([]); }
    });
    const stateSubscription = AppState.addEventListener('change', (state) => { if (state === 'active') void loadBusiness(); });
    return () => { data.subscription.unsubscribe(); stateSubscription.remove(); };
  }, [loadBusiness]);

  const createBusiness = async () => {
    if (!supabase || !businessName.trim()) return;
    setBusy(true); setNotice('');
    const { error } = await supabase.rpc('create_business', { p_name: businessName.trim() });
    setBusy(false);
    if (error) setNotice(error.message);
    else await loadBusiness();
  };

  const connectInstagram = async () => {
    if (!supabase || !businessId) return;
    setBusy(true); setNotice('');
    const { data, error } = await supabase.functions.invoke('meta-oauth-start', { body: { provider: 'instagram', businessId } });
    setBusy(false);
    if (error || !data?.authorizationUrl) {
      setNotice(data?.error ?? error?.message ?? 'Could not start Meta sign-in. Check the Supabase function setup.');
      return;
    }
    try { await Linking.openURL(data.authorizationUrl); }
    catch { setNotice('Could not open Meta sign-in on this device.'); }
  };

  const signOut = async () => { await supabase?.auth.signOut(); setNotice(''); };
  const linkedFor = (provider: string) => accounts.find((account) => account.provider === provider);

  return <SafeAreaView style={s.safe} edges={['top']}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <View style={s.header}><Pressable onPress={() => router.back()} style={s.back} accessibilityRole="button" accessibilityLabel="Go back"><Feather name="arrow-left" size={20} color={colors.brown}/></Pressable><View style={s.headerCopy}><Text style={s.title}>Connect your accounts</Text><Text style={s.subtitle}>One secure place for your business channels</Text></View><View style={s.back}/></View>
    <Card style={s.trust}><View style={s.trustIcon}><Feather name="shield" size={18} color={colors.orange}/></View><View style={s.trustCopy}><Text style={s.trustTitle}>Secure sign-in with Meta</Text><Text style={s.trustBody}>Your password stays with Meta. XSell only receives the access you approve.</Text></View></Card>
    <Card style={s.project}><View style={[s.projectDot,{backgroundColor:projectReachable?'#26A269':projectReachable===false?'#D65A36':'#B7AAA3'}]}/><Text style={s.projectText}>{!isSupabaseConfigured?'Supabase keys missing':projectReachable===null?'Checking setup…':projectReachable?'Setup ready':'Could not verify Supabase setup'}</Text><Badge label={projectReachable?'Online':isSupabaseConfigured?'Checking':'Setup needed'} tone={projectReachable?'green':'neutral'}/></Card>
    {!!notice && <Card style={s.notice}><Feather name="info" size={16} color={colors.orange}/><Text style={s.noticeText}>{notice}</Text></Card>}

    {!userEmail ? <Card style={s.setupCard}>
      <View style={s.stepHead}><View style={s.stepNumber}><Text style={s.stepNumberText}>1</Text></View><View style={s.stepCopy}><Text style={s.cardTitle}>Sign in to XSell</Text><Text style={s.cardBody}>Use your email and password or create a new account.</Text></View></View>
      <ActionButton label="Log in or sign up" onPress={() => router.push('/auth')} busy={false}/>
    </Card> : !businessId ? <Card style={s.setupCard}>
      <View style={s.stepHead}><View style={s.stepNumber}><Text style={s.stepNumberText}>2</Text></View><View style={s.stepCopy}><Text style={s.cardTitle}>Set up your business</Text><Text style={s.cardBody}>Add a business name once. You can connect channels whenever you’re ready.</Text></View></View>
      <TextInput value={businessName} onChangeText={setBusinessName} style={s.input} placeholder="Business name" placeholderTextColor={colors.muted} autoCapitalize="words"/><ActionButton label="Create business" onPress={createBusiness} busy={busy}/>
    </Card> : <Card style={s.setupCard}>
      <View style={s.businessRow}><View style={s.businessIcon}><Feather name="briefcase" size={18} color={colors.orange}/></View><View style={s.stepCopy}><Text style={s.cardTitle}>{businessName || 'Your business'}</Text><Text style={s.cardBody}>Signed in as {userEmail}</Text></View><Pressable onPress={signOut} accessibilityRole="button"><Text style={s.textLink}>Sign out</Text></Pressable></View>
      <View style={s.readyRow}><Feather name="check-circle" size={16} color="#25885D"/><Text style={s.readyText}>Ready to connect a sales channel</Text></View>
    </Card>}

    <Text style={s.section}>YOUR CHANNELS</Text>
    {channels.map((channel, index) => {
      const account = linkedFor(channel.id);
      const canConnect = channel.id === 'instagram' && Boolean(userEmail && businessId);
      return <Card key={channel.id} style={s.channel}>
        <View style={s.channelHead}><View style={[s.logo,{backgroundColor:`${channel.tint}15`}]}><Feather name={channel.icon as never} size={20} color={channel.tint}/></View><View style={s.channelName}><Text style={s.name}>{channel.name}</Text><Text style={s.kind}>{account?.username ? `@${account.username}` : channel.kind}</Text></View><Badge label={account?.status === 'connected'?'Connected':channel.id === 'instagram'?'Not connected':'Coming soon'} tone={account?.status === 'connected'?'green':'neutral'}/></View>
        <Text style={s.detail}>{account ? `${account.display_name} is linked to ${businessName || 'your business'}.` : channel.detail}</Text>
        {channel.id === 'instagram' ? <Pressable onPress={connectInstagram} disabled={!canConnect || busy} style={[s.connectButton,(!canConnect || busy)&&s.disabled]} accessibilityRole="button"><Text style={s.connectText}>{busy?'Opening Meta…':account?'Reconnect Instagram':'Connect Instagram'}</Text>{busy?<ActivityIndicator size="small" color="#fff"/>:<Feather name="arrow-up-right" size={16} color="#fff"/>}</Pressable> : <View style={s.comingSoon}><Feather name="clock" size={14} color={colors.muted}/><Text style={s.comingSoonText}>{userEmail && businessId ? 'Meta setup required' : 'Sign in to get started'}</Text></View>}
      </Card>;
    })}
    <Card style={s.foot}><Text style={s.footTitle}>What happens next?</Text><Text style={s.footBody}>Sign in, choose or create your business, then approve the Instagram account in Meta. Facebook Pages and WhatsApp Business will use Meta’s business onboarding when its app configuration is ready.</Text></Card>
  </ScrollView></SafeAreaView>;
}

function ActionButton({ label, onPress, busy }: { label: string; onPress: () => void; busy: boolean }) {
  return <Pressable onPress={onPress} disabled={busy} style={[s.actionButton,busy&&s.disabled]} accessibilityRole="button"><Text style={s.actionText}>{label}</Text>{busy?<ActivityIndicator size="small" color="#fff"/>:<Feather name="arrow-right" size={16} color="#fff"/>}</Pressable>;
}

const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.warm},content:{paddingHorizontal:18,paddingTop:8,paddingBottom:28},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:16},back:{width:34,height:38,alignItems:'center',justifyContent:'center'},headerCopy:{flex:1,alignItems:'center'},title:{fontSize:19,fontWeight:'900',color:colors.brown},subtitle:{fontSize:10,color:colors.muted,marginTop:3,textAlign:'center'},trust:{flexDirection:'row',gap:11,backgroundColor:'#FFF9F4',borderColor:'#F4E4D8',padding:14,marginBottom:10},trustIcon:{width:32,height:32,borderRadius:11,alignItems:'center',justifyContent:'center',backgroundColor:colors.softOrange},trustCopy:{flex:1},trustTitle:{fontSize:12,fontWeight:'800',color:colors.brown},trustBody:{fontSize:10,lineHeight:15,color:colors.muted,marginTop:4},project:{flexDirection:'row',alignItems:'center',gap:9,padding:11,marginBottom:14},projectDot:{width:8,height:8,borderRadius:4},projectText:{fontSize:10,fontWeight:'700',color:colors.brown,flex:1},setupCard:{padding:15,marginBottom:17},stepHead:{flexDirection:'row',alignItems:'flex-start',gap:10,marginBottom:12},stepNumber:{height:27,width:27,borderRadius:14,backgroundColor:colors.softOrange,alignItems:'center',justifyContent:'center'},stepNumberText:{color:colors.burnt,fontWeight:'900',fontSize:12},stepCopy:{flex:1},cardTitle:{fontSize:13,fontWeight:'900',color:colors.brown},cardBody:{fontSize:10,lineHeight:15,color:colors.muted,marginTop:4},input:{height:45,borderRadius:12,borderWidth:1,borderColor:'#E9DED8',backgroundColor:'#FFF',paddingHorizontal:13,color:colors.brown,fontSize:12,marginBottom:10},actionButton:{height:44,borderRadius:13,backgroundColor:colors.orange,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},actionText:{fontSize:12,color:'#fff',fontWeight:'800'},disabled:{opacity:.52},textLink:{fontSize:10,color:colors.orange,fontWeight:'800',textAlign:'center',paddingVertical:10},businessRow:{flexDirection:'row',alignItems:'center',gap:10},businessIcon:{width:37,height:37,borderRadius:12,backgroundColor:colors.softOrange,alignItems:'center',justifyContent:'center'},readyRow:{flexDirection:'row',alignItems:'center',gap:7,borderTopWidth:1,borderColor:'#F0EAE6',marginTop:13,paddingTop:12},readyText:{fontSize:10,fontWeight:'700',color:'#25885D'},section:{fontSize:10,fontWeight:'800',letterSpacing:1.2,color:colors.muted,marginBottom:9,marginLeft:4},channel:{padding:14,marginBottom:10},channelHead:{flexDirection:'row',alignItems:'center',gap:10},logo:{width:39,height:39,borderRadius:13,alignItems:'center',justifyContent:'center'},channelName:{flex:1},name:{fontSize:13,fontWeight:'900',color:colors.brown},kind:{fontSize:10,color:colors.muted,marginTop:3},detail:{fontSize:10,lineHeight:15,color:colors.muted,marginTop:11},connectButton:{height:40,borderRadius:12,backgroundColor:colors.orange,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,marginTop:12},connectText:{fontSize:11,color:'#fff',fontWeight:'800'},comingSoon:{height:38,borderRadius:12,backgroundColor:'#F4F1EF',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,marginTop:12},comingSoonText:{fontSize:10,color:colors.muted,fontWeight:'700'},notice:{flexDirection:'row',gap:9,padding:12,marginTop:3,alignItems:'center'},noticeText:{fontSize:10,lineHeight:15,color:colors.brown,flex:1},foot:{padding:14,marginTop:10},footTitle:{fontSize:11,fontWeight:'900',color:colors.brown},footBody:{fontSize:10,lineHeight:15,color:colors.muted,marginTop:5}});
