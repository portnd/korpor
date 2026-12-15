import { PASS_SHARE, questionsNeeded, QUESTIONS, type EducationLevel } from './blueprint.ts';
import { SKILLS, SUBJECT_IDS, type SkillId, type SubjectId } from './taxonomy.ts';

export interface AnsweredQuestion { skill: SkillId; correct: boolean; answered: boolean; guessed: boolean; seconds: number }
export interface SubjectResult { correct: number; total: number; need: number; passed: boolean; percent: number; needPercent: number }
export interface SkillResult { skill: SkillId; correct: number; total: number; lost: number; seconds: number; overPace: number }
export interface ExamResult {
  subjects: Record<SubjectId, SubjectResult>;
  passed: boolean;
  skills: SkillResult[];
  unanswered: number;
  luckyGuesses: number;
}

/** Applies the real rule: every subject must reach its own mark; the total does not matter. */
export function scoreExam(questions: readonly AnsweredQuestion[], level: EducationLevel): ExamResult {
  const subjects = Object.fromEntries(SUBJECT_IDS.map((s): [SubjectId, SubjectResult] => {
    const own = questions.filter((q) => SKILLS[q.skill].subject === s);
    const correct = own.filter((q) => q.correct).length, total = own.length;
    const need = total === QUESTIONS[s] ? questionsNeeded(level, s) : Math.ceil(PASS_SHARE[level][s] * total - 1e-9);
    return [s, { correct, total, need, passed: total > 0 && correct >= need, percent: total === 0 ? 0 : (100 * correct) / total, needPercent: PASS_SHARE[level][s] * 100 }];
  })) as Record<SubjectId, SubjectResult>;
  const skills = [...new Set(questions.map((q) => q.skill))].map((skill): SkillResult => {
    const own = questions.filter((q) => q.skill === skill);
    const correct = own.filter((q) => q.correct).length, seconds = own.reduce((t, q) => t + q.seconds, 0);
    return { skill, correct, total: own.length, lost: own.length - correct, seconds, overPace: Math.max(0, seconds - own.length * SKILLS[skill].paceSeconds) };
  }).sort((a, b) => b.lost - a.lost || b.overPace - a.overPace);
  return {
    subjects, skills, passed: SUBJECT_IDS.every((s) => subjects[s].passed),
    unanswered: questions.filter((q) => !q.answered).length,
    luckyGuesses: questions.filter((q) => q.guessed && q.correct).length,
  };
}
