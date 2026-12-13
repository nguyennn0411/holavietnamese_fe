// Learners cannot complete these types yet, so they never hold back later activities.
const NON_BLOCKING_TYPES = ['AI_CONVERSATION', 'AI_ROLEPLAY', 'PRONUNCIATION'];

/**
 * Activities are done in order: one opens once every required activity before it is completed.
 * Completed activities always stay open. Mirrors ActivityProgressService.activityLocked on the server.
 */
export function lockedActivityIds(activities = [], progress = null) {
  const completed = new Set(
    (progress?.activities || [])
      .filter((item) => item.status === 'COMPLETED')
      .map((item) => String(item.activityId))
  );
  const locked = new Set();
  let blocked = false;
  activities.forEach((activity) => {
    const id = String(activity.id);
    if (completed.has(id)) return;
    if (blocked) locked.add(id);
    const required = activity.isRequired !== false && activity.isRequired !== 0;
    if (required && !NON_BLOCKING_TYPES.includes(activity.activityType)) blocked = true;
  });
  return locked;
}

/** Index of the first activity that is open and not completed yet, or 0 when everything is done. */
export function nextOpenActivityIndex(activities = [], progress = null) {
  const index = activities.findIndex(
    (activity) => !progress?.activities?.some(
      (item) => String(item.activityId) === String(activity.id) && item.status === 'COMPLETED'
    )
  );
  return index >= 0 ? index : 0;
}
