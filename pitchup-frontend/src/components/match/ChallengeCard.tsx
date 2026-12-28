import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CalendarDays, Check, X } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card } from '../ui';
import { PlaceDetail } from '../location/PlaceDetail';
import { colors, spacing } from '../../theme';
import { formatName } from '../../lib/format';
import type { ChallengeItem } from '../../data/mappers';
import { Detail } from './MatchRequestCard';

interface Props {
  item: ChallengeItem;
  busy?: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function ChallengeCard({ item, busy, onAccept, onDecline }: Props) {
  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Avatar name={item.challengingTeamName} />
        <View style={styles.team}>
          <AppText variant="subheading" numberOfLines={1}>
            {item.challengingTeamName}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            {item.challengingCaptainName ? `Captain · ${item.challengingCaptainName}` : 'wants to play you'}
          </AppText>
        </View>
        <Badge label={formatName(item.matchFormat)} tone={item.matchFormat === 'TAPE_BALL' ? 'accent' : 'success'} />
      </View>
      <View style={styles.details}>
        <Detail icon={CalendarDays} text={item.matchDateTime} />
        <PlaceDetail place={item.place} />
      </View>
      <View style={styles.actions}>
        <Button title="Decline" icon={X} variant="outline" size="sm" onPress={onDecline} disabled={busy} style={styles.action} />
        <Button title="Accept" icon={Check} size="sm" onPress={onAccept} loading={busy} style={styles.action} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  team: { flex: 1 },
  details: { gap: 8, marginVertical: spacing.sm - 2 },
  actions: { flexDirection: 'row', gap: spacing.xs },
  action: { flex: 1 },
});
