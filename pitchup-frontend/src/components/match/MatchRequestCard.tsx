import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CalendarDays, CircleCheck, CircleX, Pencil, Swords, Target, X } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card } from '../ui';
import { PlaceDetail } from '../location/PlaceDetail';
import { colors, spacing } from '../../theme';
import { formatName } from '../../lib/format';
import type { MatchRequestItem } from '../../data/mappers';

interface Props {
  item: MatchRequestItem;
  isOwnTeam?: boolean;
  onChallenge?: () => void;
  /** for my own request */
  onEdit?: () => void;
  onCancel?: () => void;
  /** shown instead of the usual buttons */
  footer?: React.ReactNode;
  // why this request was recommended (6.3); shown as small badges when given
  reasons?: string[];
}

export function MatchRequestCard({ item, isOwnTeam, onChallenge, onEdit, onCancel, footer, reasons }: Props) {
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
        <PlaceDetail place={item.place} />
        <Detail icon={Target} text={`Looking for ${item.opponentLevel.toLowerCase()} opponents`} />
      </View>

      {reasons && reasons.length > 0 ? (
        <View style={styles.reasons}>
          {reasons.map((r) => (
            <Badge key={r} label={r} tone="info" />
          ))}
        </View>
      ) : null}

      {footer ? (
        footer
      ) : isOwnTeam ? (
        <>
          <View style={styles.own}>
            <AppText variant="captionMedium" color={colors.primaryMuted}>
              Your match request · waiting for challengers
            </AppText>
          </View>
          <View style={styles.actions}>
            <Button title="Edit" icon={Pencil} size="sm" variant="outline" onPress={onEdit} style={styles.action} />
            <Button title="Cancel request" icon={X} size="sm" variant="danger" onPress={onCancel} style={styles.action} />
          </View>
        </>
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
  actions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  action: { flex: 1 },
  own: {
    backgroundColor: colors.primaryLight,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
});
