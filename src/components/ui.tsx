import { PropsWithChildren } from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius } from '@/theme';

export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) { return <View style={[styles.card, style]}>{children}</View>; }
export function SectionTitle({ title, action }: { title: string; action?: string }) { return <View style={styles.section}><Text style={styles.heading}>{title}</Text>{action ? <Text style={styles.action}>{action}</Text> : null}</View>; }
export function Badge({ label, tone = 'orange' }: { label: string; tone?: 'orange' | 'green' | 'amber' | 'neutral' }) { return <View style={[styles.badge, { backgroundColor: tone === 'green' ? colors.greenBg : tone === 'amber' ? colors.amberBg : tone === 'neutral' ? '#F0EDEA' : colors.softOrange }]}><Text style={[styles.badgeText, { color: tone === 'green' ? colors.green : tone === 'amber' ? colors.amber : tone === 'neutral' ? colors.muted : colors.burnt }]}>{label}</Text></View>; }
const styles = StyleSheet.create({ card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, borderWidth: 1, borderColor: '#F0EAE6' }, section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }, heading: { color: colors.brown, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 }, action: { color: colors.orange, fontSize: 13, fontWeight: '700' }, badge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20, alignSelf: 'flex-start' }, badgeText: { fontSize: 10, fontWeight: '800' } });
