import { StyleSheet, View } from 'react-native';
import { Dumbbell, ThumbsUp, TrendingDown, TrendingUp, Equal, Target, type LucideIcon } from 'lucide-react-native';
import { AppText, Card, SectionHeader } from '../ui';
import type { Report, ReportPoint, Trend } from '../../api/analysis';
import { timeAgo } from '../../lib/format';
import { colors, radius, spacing } from '../../theme';

const TRENDS: Record<Trend, { icon: LucideIcon; text: string; color: string; bg: string }> = {
  IMPROVING: { icon: TrendingUp, text: 'Improving compared with your earlier matches', color: colors.primaryDark, bg: colors.primaryLight },
  STEADY: { icon: Equal, text: 'Steady compared with your earlier matches', color: colors.infoText, bg: colors.infoBg },
  DROPPING: { icon: TrendingDown, text: 'Below your earlier matches lately', color: colors.warningText, bg: colors.warningBg },
};

export function ReportView({ report }: { report: Report }) {
  const trend = report.trend ? TRENDS[report.trend] : null;
  return (
    <>
      <Card>
        <AppText variant="body">{report.summary}</AppText>
        {trend ? (
          <View style={[styles.trend, { backgroundColor: trend.bg }]}>
            <trend.icon size={18} color={trend.color} />
            <AppText variant="captionMedium" color={trend.color} style={styles.flex}>
              {trend.text}
            </AppText>
          </View>
        ) : null}
        <AppText variant="caption" color={colors.textMuted} style={styles.made}>
          Written by AI from your last {report.matches} scored matches · {timeAgo(report.createdAt)}
        </AppText>
      </Card>

      <Points title="Strengths" icon={ThumbsUp} color={colors.primary} points={report.strengths} />
      <Points title="Weak points" icon={Target} color={colors.accentText} points={report.weaknesses} />
      <Points title="What to practise" icon={Dumbbell} color={colors.infoText} points={report.tips} />
    </>
  );
}

function Points({ title, icon: Icon, color, points }: { title: string; icon: LucideIcon; color: string; points: ReportPoint[] }) {
  if (points.length === 0) return null;
  return (
    <>
      <SectionHeader title={title} />
      <Card padded={false}>
        {points.map((p, i) => (
          <View key={i} style={[styles.point, i > 0 && styles.border]}>
            <Icon size={18} color={color} style={styles.icon} />
            <View style={styles.flex}>
              <AppText variant="subheading">{p.title}</AppText>
              <AppText variant="body" color={colors.text}>
                {p.text}
              </AppText>
              {/* our own number, not one the AI wrote */}
              <View style={styles.fact}>
                <AppText variant="caption" color={colors.textMuted}>
                  {p.fact.label}: <AppText variant="label">{p.fact.value}</AppText> ({p.fact.note})
                </AppText>
              </View>
            </View>
          </View>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  trend: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, padding: 12, marginTop: 12 },
  made: { marginTop: 12 },
  point: { flexDirection: 'row', gap: 12, padding: spacing.sm },
  border: { borderTopWidth: 1, borderTopColor: colors.divider },
  icon: { marginTop: 2 },
  fact: { alignSelf: 'flex-start', backgroundColor: colors.pillBg, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6, marginTop: 8 },
});
