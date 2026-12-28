import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { BarChart3, Crown, Pencil, Trash2 } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card, EmptyState, SectionHeader } from '../ui';
import { AnalysisLink } from '../analysis/AnalysisLink';
import { LeadersCard, TeamMatchList, TeamRecordCard } from '../stats';
import type { Team, TeamMember } from '../../api/team';
import type { TeamStats } from '../../api/stats';
import { statText } from '../../lib/stats';
import { formatLabels } from '../../constants/formats';
import { roleLabels, type PlayerRole } from '../../constants/roles';
import { colors, spacing } from '../../theme';

interface Props {
  team: Team;
  /** null while loading or if stats failed; the squad still shows */
  stats: TeamStats | null;
  /** the captain's edit button */
  onEdit?: () => void;
  /** only the captain's screen passes this; without it there are no remove buttons */
  onRemovePlayer?: (member: TeamMember) => void;
}

// Everything about a team that captains and players both see:
// name, record, top performers and the squad.
export function TeamOverview({ team: t, stats, onEdit, onRemovePlayer }: Props) {
  const members = t.members;
  const squadSize = `${members.length} ${members.length === 1 ? 'player' : 'players'}`;

  return (
    <>
      <View style={styles.identity}>
        <Avatar name={t.name} size={64} />
        <View style={styles.identityText}>
          <AppText variant="display" numberOfLines={2}>
            {t.name}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {[t.city, t.preferredFormat ? formatLabels[t.preferredFormat as keyof typeof formatLabels] : null, squadSize]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
        </View>
        {onEdit ? <Button title="Edit" icon={Pencil} size="sm" variant="outline" fullWidth={false} onPress={onEdit} /> : null}
      </View>

      <AnalysisLink
        title="Team analysis"
        subtitle="What your team does well and what to practise"
        onPress={() => router.push({ pathname: '/team-analysis/[teamId]', params: { teamId: t.id } })}
      />

      {/* Record and leaders (module 6.6) */}
      {stats ? (
        <>
          <SectionHeader title="Team record" />
          {stats.record.played === 0 ? (
            <EmptyState icon={BarChart3} title="No completed matches yet" message="Results, totals and top performers appear here after your first finished match." />
          ) : (
            <>
              <TeamRecordCard record={stats.record} />
              {stats.topRunScorers.length ? (
                <LeadersCard
                  title="Top run scorers"
                  unit="runs"
                  leaders={stats.topRunScorers.map((r) => ({
                    ...r,
                    value: String(r.runs),
                    detail: `${r.innings} innings · SR ${statText(r.balls ? (r.runs / r.balls) * 100 : null, 0)}`,
                  }))}
                />
              ) : null}
              {stats.topWicketTakers.length ? (
                <LeadersCard
                  title="Top wicket takers"
                  unit="wkts"
                  leaders={stats.topWicketTakers.map((r) => ({
                    ...r,
                    value: String(r.wickets),
                    detail: `${r.runs} runs · econ ${statText(r.balls ? r.runs / (r.balls / 6) : null)}`,
                  }))}
                />
              ) : null}
              <SectionHeader title="Matches played" meta={`${stats.record.played} total`} />
              <TeamMatchList results={stats.record.results} />
            </>
          )}
        </>
      ) : null}

      {/* Squad */}
      <SectionHeader title="Squad" meta={squadSize} />
      <Card padded={false}>
        {members.map((m, i) => {
          const isCaptain = m.userId === t.captainId;
          return (
            <Pressable
              key={m.id}
              // registered players open their career stats; guests have no profile
              disabled={!m.userId}
              onPress={() => m.userId && router.push({ pathname: '/player/[userId]', params: { userId: m.userId } })}
              style={({ pressed }) => [styles.member, i > 0 && styles.memberBorder, pressed && styles.memberPressed]}
            >
              <Avatar name={m.name} photo={m.photo} size={38} />
              <View style={styles.memberInfo}>
                <View style={styles.memberNameRow}>
                  <AppText variant="subheading" numberOfLines={1} style={styles.flexShrink}>
                    {m.name}
                  </AppText>
                  {isCaptain ? <Crown size={14} color={colors.warningText} /> : null}
                </View>
                <AppText variant="caption" color={colors.textMuted}>
                  {m.role ? roleLabels[m.role as PlayerRole] : 'Role not set'}
                </AppText>
              </View>
              {!m.userId ? <Badge label="Guest" /> : null}
              {onRemovePlayer && !isCaptain ? (
                <Pressable onPress={() => onRemovePlayer(m)} hitSlop={10} accessibilityLabel={`Remove ${m.name}`} style={styles.remove}>
                  <Trash2 size={17} color={colors.textSubtle} />
                </Pressable>
              ) : null}
            </Pressable>
          );
        })}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  identityText: { flex: 1, gap: 4 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.sm, paddingVertical: 12 },
  memberBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  memberPressed: { backgroundColor: colors.surface },
  memberInfo: { flex: 1 },
  memberNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flexShrink: { flexShrink: 1 },
  remove: { padding: 4 },
});
