import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CalendarDays, CircleCheck, CircleX, MapPin, Swords, Target } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card } from '../ui';
import { colors, spacing } from '../../theme';
import { formatName } from '../../lib/format';
import type { MatchRequestItem } from '../../data/mappers';

interface Props {
  item: MatchRequestItem;
  isOwnTeam: boolean;
  onChallenge: () => void;
  // why this request was recommended (6.3); shown as small badges when given
  reasons?: string[];
}

export function MatchRequestCard({ item, isOwnTeam, onChallenge, reasons }: Props) {
  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Avatar name={item.teamName} />
        <View style={styles.team}>
          <AppText variant="subheading" numberOfLines={1}>
            {item.teamName}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            Captain · {item.captainName}
          </AppText>
        </View>
        <Badge label={formatName(item.format === 'Any' ? null : item.format)} tone={item.format === 'TAPE_BALL' ? 'accent' : 'success'} />
      </View>

      <View style={styles.details}>
        <Detail icon={CalendarDays} text={item.dateTime} />
        <Detail icon={MapPin} text={item.city ? `${item.ground}, ${item.city}` : item.ground} />
        <Detail icon={Target} text={`Looking for ${item.opponentLevel.toLowerCase()} opponents`} />
      </View>

      {reasons && reasons.length > 0 ? (
        <View style={styles.reasons}>
          {reasons.map((r) => (
            <Badge key={r} label={r} tone="info" />
          ))}
        </View>
      ) : null}

      {isOwnTeam ? (
        <View style={styles.own}>
          <AppText variant="captionMedium" color={colors.primaryMuted}>
            Your match request · waiting for challengers
          </AppText>
        </View>
      ) : item.myChallengeStatus === 'REJECTED' ? (
        <Button title="Challenge declined" icon={CircleX} size="sm" variant="secondary" disabled onPress={onChallenge} />
      ) : item.myChallengeStatus ? (
        <Button title="Challenge sent" icon={CircleCheck} size="sm" variant="secondary" disabled onPress={onChallenge} />
      ) : (
        <Button title="Send Challenge" icon={Swords} size="sm" variant="secondary" onPress={onChallenge} />
      )}
    </Card>
  );
}

export function Detail({ icon: Icon, text }: { icon: React.ComponentType<{ size?: number; color?: string }>; text: string }) {
  return (
    <View style={styles.detail}>
      <Icon size={15} color={colors.textMuted} />
      <AppText variant="caption" color={colors.text} style={styles.detailText} numberOfLines={1}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  team: { flex: 1 },
  details: { gap: 8, marginVertical: spacing.sm - 2 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { flex: 1 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm - 2 },
  own: {
    backgroundColor: colors.primaryLight,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
});
