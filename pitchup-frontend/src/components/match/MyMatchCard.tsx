import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ban, CalendarDays, ClipboardList, Hourglass, Mail, Phone, Play, Radio, Trophy, X } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card } from '../ui';
import { PlaceDetail } from '../location/PlaceDetail';
import { colors, radius, spacing } from '../../theme';
import { formatName } from '../../lib/format';
import { STATUS_LABEL, STATUS_TONE, getStatusActions } from '../../constants/matchStatus';
import type { MyMatchItem } from '../../data/mappers';
import { Detail } from './MatchRequestCard';

interface Props {
  match: MyMatchItem;
  onConfirm: () => void;
  onCancel: () => void;
}

export function MyMatchCard({ match, onConfirm, onCancel }: Props) {
  const isChallenger = match.challengingTeamId === match.myTeamId;
  const opponent = isChallenger
    ? { captain: match.homeCaptainName, email: match.homeCaptainEmail, phone: match.homeCaptainPhone }
    : { captain: match.challengingCaptainName, email: match.challengingCaptainEmail, phone: match.challengingCaptainPhone };
  // players can follow the match, but only captains confirm, cancel or call
  const actions = match.isCaptain && !match.needsResult ? getStatusActions(match.status, isChallenger) : [];
  // an unscored match is finished from its page: add a result, or answer one
  const answerNeeded = match.isCaptain && match.result !== null && match.result.enteredByTeamId !== match.myTeamId;
  const openLabel =
    match.status === 'IN_PROGRESS'
      ? 'Live score'
      : match.status === 'COMPLETED'
        ? match.result
          ? 'View result'
          : 'View scorecard'
        : match.needsResult && match.isCaptain
          ? match.result
            ? answerNeeded
              ? 'Check the result'
              : 'Open match'
            : 'Add result'
          : 'Open match';

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="captionMedium" color={colors.textMuted}>
          {formatName(match.format)}
        </AppText>
        <Badge label={STATUS_LABEL[match.status]} tone={STATUS_TONE[match.status]} />
      </View>

      <View style={styles.teams}>
        <TeamSide name={match.homeTeamName} caption="Host" />
        <View style={styles.vs}>
          <AppText variant="overline" color={colors.textSubtle}>
            vs
          </AppText>
        </View>
        <TeamSide name={match.challengingTeamName} caption="Challenger" alignEnd />
      </View>

      <View style={styles.details}>
        <Detail icon={CalendarDays} text={match.dateTime} />
        <PlaceDetail place={match.place} showMaps={match.status !== 'COMPLETED' && match.status !== 'CANCELLED'} />
      </View>

      {match.status === 'PENDING' ? (
        <View style={styles.note}>
          <Hourglass size={16} color={colors.warningText} />
          <AppText variant="caption" color={colors.warningText} style={styles.noteText}>
            {isChallenger && match.isCaptain
              ? `${match.homeTeamName} accepted your challenge. Confirm to lock in the match.`
              : `Waiting for ${match.challengingTeamName} to confirm.`}
          </AppText>
        </View>
      ) : null}
      {match.needsResult ? (
        <View style={styles.note}>
          <Hourglass size={16} color={colors.warningText} />
          <AppText variant="caption" color={colors.warningText} style={styles.noteText}>
            {!match.result
              ? 'The match time has passed and there is no result yet.'
              : `${match.result.text}. ${answerNeeded ? 'Is this right?' : 'Waiting for the other captain to confirm.'}`}
          </AppText>
        </View>
      ) : null}
      {match.status === 'COMPLETED' ? (
        <View style={[styles.note, styles.noteResult]}>
          <Trophy size={16} color={colors.primary} />
          <AppText variant="captionMedium" color={colors.primaryDark} style={styles.noteText}>
            {match.resultText ?? 'Match completed'}
          </AppText>
        </View>
      ) : null}

      {match.cancelText ? (
        <View style={[styles.note, styles.noteCancelled]}>
          <Ban size={16} color={colors.error} />
          <AppText variant="caption" color={colors.error} style={styles.noteText}>
            {match.cancelText}
          </AppText>
        </View>
      ) : null}

      {match.isCaptain && match.status !== 'CANCELLED' && match.status !== 'COMPLETED' ? (
        <View style={styles.contact}>
          <AppText variant="overline" color={colors.textSubtle}>
            Opponent captain
          </AppText>
          <AppText variant="subheading" style={styles.captain}>
            {opponent.captain}
          </AppText>
          <View style={styles.contactRow}>
            {opponent.phone ? (
              <ContactButton icon={Phone} label="Call" onPress={() => Linking.openURL(`tel:${opponent.phone}`)} />
            ) : null}
            {opponent.email ? (
              <ContactButton icon={Mail} label="Email" onPress={() => Linking.openURL(`mailto:${opponent.email}`)} />
            ) : null}
          </View>
        </View>
      ) : null}

      {match.status === 'CONFIRMED' || match.status === 'IN_PROGRESS' || match.status === 'COMPLETED' ? (
        <Button
          title={openLabel}
          icon={match.needsResult ? Trophy : match.status === 'CONFIRMED' ? Play : match.status === 'IN_PROGRESS' ? Radio : ClipboardList}
          size="sm"
          variant={match.status === 'COMPLETED' ? 'outline' : 'primary'}
          onPress={() =>
            match.status === 'COMPLETED'
              ? router.push({ pathname: '/match/[id]/scorecard', params: { id: match.id } })
              : router.push({ pathname: '/match/[id]', params: { id: match.id } })
          }
          style={styles.open}
        />
      ) : null}

      {actions.length > 0 ? (
        <View style={styles.actions}>
          {actions.map((action) => (
            <Button
              key={action.next}
              title={action.label}
              size="sm"
              icon={action.variant === 'danger' ? X : undefined}
              variant={action.variant}
              onPress={action.next === 'CANCELLED' ? onCancel : onConfirm}
              style={styles.action}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function TeamSide({ name, caption, alignEnd }: { name: string; caption: string; alignEnd?: boolean }) {
  return (
    <View style={[styles.side, alignEnd && styles.sideEnd]}>
      <Avatar name={name} size={40} />
      <AppText variant="subheading" numberOfLines={2} align={alignEnd ? 'right' : 'left'} style={styles.sideName}>
        {name}
      </AppText>
      <AppText variant="caption" color={colors.textSubtle}>
        {caption}
      </AppText>
    </View>
  );
}

function ContactButton({ icon: Icon, label, onPress }: { icon: typeof Phone; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.contactBtn, pressed && styles.contactBtnPressed]}>
      <Icon size={15} color={colors.primary} />
      <AppText variant="label" color={colors.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  teams: { flexDirection: 'row', alignItems: 'flex-start', marginVertical: spacing.sm },
  side: { flex: 1, gap: 6 },
  sideEnd: { alignItems: 'flex-end' },
  sideName: { marginTop: 2 },
  vs: {
    marginTop: 10,
    width: 32,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.pillBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  details: { gap: 8, paddingTop: spacing.sm - 4, borderTopWidth: 1, borderTopColor: colors.divider },
  note: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    backgroundColor: colors.warningBg,
    borderRadius: radius.sm,
    padding: 10,
    marginTop: spacing.sm - 4,
  },
  noteResult: { backgroundColor: colors.primaryLight },
  noteCancelled: { backgroundColor: colors.dangerBg },
  open: { marginTop: spacing.sm },
  noteText: { flex: 1 },
  contact: { marginTop: spacing.sm - 4, paddingTop: spacing.sm - 4, borderTopWidth: 1, borderTopColor: colors.divider },
  captain: { marginTop: 2 },
  contactRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
  },
  contactBtnPressed: { opacity: 0.8 },
  actions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  action: { flex: 1 },
});
