import { lazy } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { FocusLayout, Layout, ReaderLayout } from './components/Layout';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const LearnPage = lazy(() => import('./pages/LearnPage'));
const ReviewPage = lazy(() => import('./pages/ReviewPage'));
const QuizSetupPage = lazy(() => import('./pages/QuizSetupPage'));
const QuizRunPage = lazy(() => import('./pages/QuizRunPage'));
const ExamSetupPage = lazy(() => import('./pages/ExamSetupPage'));
const ExamRunPage = lazy(() => import('./pages/ExamRunPage'));
const SubjectsPage = lazy(() => import('./pages/SubjectsPage'));
const SubjectDetailPage = lazy(() => import('./pages/SubjectDetailPage'));
const TopicPage = lazy(() => import('./pages/TopicPage'));
const NoteReaderPage = lazy(() => import('./pages/NoteReaderPage'));
const NoteEditorPage = lazy(() => import('./pages/NoteEditorPage'));
const CardEditorPage = lazy(() => import('./pages/CardEditorPage'));
const ImportPage = lazy(() => import('./pages/ImportPage'));
const ImportHelpPage = lazy(() => import('./pages/ImportHelpPage'));
const StatsPage = lazy(() => import('./pages/StatsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const CoursesPage = lazy(() => import('./pages/CoursesPage'));
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'));
const NewCoursePage = lazy(() => import('./pages/NewCoursePage'));
const BookPage = lazy(() => import('./pages/BookPage'));
const BookSubjectPage = lazy(() => import('./pages/BookSubjectPage'));
const ScriptPage = lazy(() => import('./pages/ScriptPage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const LessonEditorPage = lazy(() => import('./pages/LessonEditorPage'));
const LessonReaderPage = lazy(() => import('./pages/LessonReaderPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="book" element={<BookPage />} />
          <Route path="book/:subjectId" element={<BookSubjectPage />} />
          <Route path="book/:subjectId/skripta" element={<ScriptPage />} />
          <Route path="book/:subjectId/mapa" element={<MapPage />} />
          <Route path="book/:subjectId/new-lesson" element={<LessonEditorPage />} />
          <Route path="book/:subjectId/lessons/:lessonId/edit" element={<LessonEditorPage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="courses/new" element={<NewCoursePage />} />
          <Route path="courses/:courseId" element={<CourseDetailPage />} />
          <Route path="learn" element={<LearnPage />} />
          <Route path="learn/quiz" element={<QuizSetupPage />} />
          <Route path="learn/exam" element={<ExamSetupPage />} />
          <Route path="subjects" element={<SubjectsPage />} />
          <Route path="subjects/:subjectId" element={<SubjectDetailPage />} />
          <Route path="subjects/:subjectId/topics/:topicId" element={<TopicPage />} />
          <Route path="subjects/:subjectId/topics/:topicId/read" element={<NoteReaderPage />} />
          <Route path="subjects/:subjectId/topics/:topicId/notes/:noteId" element={<NoteEditorPage />} />
          <Route path="subjects/:subjectId/topics/:topicId/cards/:cardId" element={<CardEditorPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="import/help" element={<ImportHelpPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route element={<ReaderLayout />}>
          <Route path="book/:subjectId/lessons/:lessonId" element={<LessonReaderPage />} />
        </Route>
        <Route element={<FocusLayout />}>
          <Route path="learn/review" element={<ReviewPage />} />
          <Route path="learn/quiz/run" element={<QuizRunPage />} />
          <Route path="learn/exam/run" element={<ExamRunPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
