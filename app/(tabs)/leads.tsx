import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Card } from '@/components/ui';
import { colors } from '@/theme';

const data = [
  { name: 'Nethmi Perera', initials: 'NP', product: 'Oversized Tee · Instagram', status: 'Interested', tone: 'green' as const, time: '10:24 AM', bg: '#EAD7C9' },
  { name: 'Kavindu Silva', initials: 'KS', product: 'Hoodie · WhatsApp', status: 'Follow-up', tone: 'amber' as const, time: '9:47 AM', bg: '#F3D9AC' },
  { name: 'Ayesha Fernando', initials: 'AF', product: 'Product enquiry · Facebook', status: 'New', tone: 'orange' as const, time: '9:20 AM', bg: '#D8E2D1' },
  { name: 'Ishara Madushani', initials: 'IM', product: 'Price & colours · Instagram', status: 'Interested', tone: 'green' as const, time: 'Yesterday', bg: '#E7D8E2' },
  { name: 'Tharindu Rajapaksha', initials: 'TR', product: 'Bulk order · WhatsApp', status: 'New', tone: 'orange' as const, time: 'Yesterday', bg: '#E5D8C4' },
];
export default function Leads() {
  const [filter, setFilter] = useState('All'); const [query, setQuery] = useState('');
  const rows = useMemo(() => data.filter(x => (filter === 'All' || x.status === filter) && x.name.toLowerCase().includes(query.toLowerCase())), [filter, query]);
  return <SafeAreaView style={s.safe} edges={['top']}><View style={s.header}><View><Text style={s.title}>Leads</Text><Text style={s.subtitle}>People interested in your products</Text></View><Pressable onPress={() => Alert.alert("Coming soon", "Lead creation will be available in the next build.")} accessibilityRole="button" accessibilityLabel="Add lead"><Feather name="plus-circle" size={23} color={colors.orange}/></Pressable></View>
    <View style={s.search}><Feather name="search" size={17} color={colors.muted}/><TextInput value={query} onChangeText={setQuery} placeholder="Search leads" placeholderTextColor="#A99E98" style={s.input}/></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>{['All','New','Interested','Follow-up','Converted'].map(x=><Text key={x} onPress={()=>setFilter(x)} style={[s.chip,x===filter&&s.active]}>{x}{x==='All'?' 76':''}</Text>)}</ScrollView>
    <ScrollView contentContainerStyle={s.list}>{rows.map(x=><Card key={x.name} style={s.row}><View style={[s.avatar,{backgroundColor:x.bg}]}><Text style={s.initial}>{x.initials}</Text></View><View style={s.copy}><View style={s.rowTop}><Text style={s.name}>{x.name}</Text><Text style={s.time}>{x.time}</Text></View><Text style={s.product}>{x.product}</Text><View style={s.status}><Badge label={x.status} tone={x.tone}/></View></View><Feather name="chevron-right" size={17} color="#B2A7A1"/></Card>)}{rows.length===0&&<Text style={s.empty}>No leads match this search.</Text>}<Text style={s.demo}>Demo leads · Connect your accounts for real enquiries</Text></ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.warm},header:{paddingHorizontal:20,paddingTop:8,paddingBottom:16,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},title:{fontSize:28,fontWeight:'900',color:colors.brown},subtitle:{fontSize:12,color:colors.muted,marginTop:3},search:{marginHorizontal:18,flexDirection:'row',alignItems:'center',gap:9,backgroundColor:'white',paddingHorizontal:13,height:45,borderRadius:14,borderWidth:1,borderColor:colors.line},input:{flex:1,fontSize:13,color:colors.brown},filters:{gap:8,paddingHorizontal:18,paddingVertical:14},chip:{backgroundColor:'white',paddingHorizontal:14,paddingVertical:9,borderRadius:20,overflow:'hidden',fontSize:11,fontWeight:'700',color:colors.muted},active:{backgroundColor:colors.orange,color:'white'},list:{paddingHorizontal:18,gap:9,paddingBottom:24},row:{flexDirection:'row',alignItems:'center',padding:13,gap:11},avatar:{width:42,height:42,borderRadius:15,alignItems:'center',justifyContent:'center'},initial:{fontSize:12,fontWeight:'800',color:colors.brown},copy:{flex:1},rowTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},name:{fontSize:12,fontWeight:'800',color:colors.brown},time:{fontSize:9,color:colors.muted},product:{fontSize:10,color:colors.muted,marginTop:5},status:{marginTop:7},empty:{textAlign:'center',color:colors.muted,padding:28},demo:{textAlign:'center',fontSize:10,color:'#9A6A43',padding:14}});
