import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Card } from '@/components/ui';
import { colors } from '@/theme';

const rows = [
  { icon: 'share-2', title: 'Connected accounts', detail: 'Instagram, Facebook and WhatsApp', route: '/connected-accounts' },
  { icon: 'zap', title: 'Automations', detail: 'Coming soon', route: null },
  { icon: 'credit-card', title: 'Payments and shipping', detail: 'Coming soon', route: null },
  { icon: 'help-circle', title: 'Help and support', detail: 'Coming soon', route: null },
];

export default function ProfileScreen() {
  return <SafeAreaView style={s.safe} edges={['top']}><ScrollView contentContainerStyle={s.content}>
    <View style={s.header}><Pressable onPress={() => router.back()} style={s.back} accessibilityRole="button" accessibilityLabel="Go back"><Feather name="arrow-left" size={20} color={colors.brown}/></Pressable><Text style={s.title}>Business profile</Text><View style={s.back}/></View>
    <Card style={s.business}><View style={s.identity}><View style={s.avatar}><Text style={s.avatarText}>S</Text></View><View><Text style={s.businessName}>Sarah’s Boutique</Text><Text style={s.owner}>Sarah · Owner</Text></View></View><View style={s.businessFoot}><Badge label="Demo workspace" tone="neutral"/><Text style={s.country}>India · INR</Text></View></Card>
    <Text style={s.section}>WORKSPACE</Text>
    <Card style={s.menu}>{rows.map((row, i) => <Pressable key={row.title} disabled={!row.route} onPress={() => row.route && router.push(row.route as never)} accessibilityRole={row.route ? 'button' : undefined} style={[s.row, i > 0 && s.border]}><View style={s.rowIcon}><Feather name={row.icon as never} size={18} color={row.route ? colors.orange : colors.muted}/></View><View style={s.rowCopy}><Text style={s.rowTitle}>{row.title}</Text><Text style={s.rowDetail}>{row.detail}</Text></View>{row.route ? <Feather name="chevron-right" size={18} color="#B7AAA3"/> : <Badge label="Soon" tone="neutral"/>}</Pressable>)}</Card>
    <Text style={s.note}>Your business settings and connected account permissions will live here.</Text>
  </ScrollView></SafeAreaView>;
}

const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.warm},content:{paddingHorizontal:18,paddingTop:8,paddingBottom:30},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:20},back:{width:38,height:38,alignItems:'center',justifyContent:'center'},title:{fontSize:19,fontWeight:'900',color:colors.brown},business:{padding:16,marginBottom:24},identity:{flexDirection:'row',alignItems:'center',gap:12},avatar:{width:48,height:48,borderRadius:17,backgroundColor:'#EBD9C7',alignItems:'center',justifyContent:'center'},avatarText:{fontSize:19,fontWeight:'900',color:colors.brown},businessName:{fontSize:16,fontWeight:'900',color:colors.brown},owner:{fontSize:12,color:colors.muted,marginTop:4},businessFoot:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:15},country:{fontSize:11,color:colors.muted,fontWeight:'600'},section:{fontSize:10,fontWeight:'800',letterSpacing:1.2,color:colors.muted,marginBottom:9,marginLeft:4},menu:{paddingHorizontal:14,paddingVertical:2},row:{minHeight:70,flexDirection:'row',alignItems:'center',gap:11},border:{borderTopWidth:1,borderColor:'#F1ECE8'},rowIcon:{width:36,height:36,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:colors.softOrange},rowCopy:{flex:1},rowTitle:{fontSize:13,fontWeight:'800',color:colors.brown},rowDetail:{fontSize:10,color:colors.muted,marginTop:4},note:{textAlign:'center',fontSize:11,lineHeight:17,color:colors.muted,marginTop:18,paddingHorizontal:20}});
