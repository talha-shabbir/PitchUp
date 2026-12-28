// Rules for "need players" posts. Pure functions, easy to test.

interface MatchTime {
  status: string;
  matchDateTime: Date;
}

/** Players can only be found for a match that is still going to be played. */
export const isUpcoming = (match: MatchTime, now = new Date()) =>
  (match.status === 'PENDING' || match.status === 'CONFIRMED') &&
  match.matchDateTime > now;

/** Places still free: accepted players fill one each. */
export const spotsLeft = (post: {
  playersNeeded: number;
  offers: { status: string }[];
}) =>
  Math.max(
    post.playersNeeded -
      post.offers.filter((o) => o.status === 'ACCEPTED').length,
    0,
  );
