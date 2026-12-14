// Bài đã hoàn thành chưa.
export function isLessonCompleted(lesson) {
  return lesson?.isCompleted === true || lesson?.learningStatus === 'COMPLETED';
}

// Gắn trạng thái khóa tuần tự cho danh sách bài.
export function applySequentialLessonLocks(lessons = []) {
  let allPreviousLessonsCompleted = true;

  return lessons.map((lesson) => {
    const completed = isLessonCompleted(lesson);
    const result = {
      ...lesson,
      isCompleted: completed,
      isLocked: !allPreviousLessonsCompleted,
    };

    allPreviousLessonsCompleted = allPreviousLessonsCompleted && completed;
    return result;
  });
}
