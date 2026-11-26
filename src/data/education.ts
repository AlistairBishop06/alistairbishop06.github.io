import { contentValue } from './publicContent';

export const defaultEducation = [
  {
    qualification: 'BSc Computer Science',
    institution: 'University of Exeter',
    period: 'Current',
    details: 'Software engineering, algorithms, networking, computer vision and human-computer interaction. Predicted First',
  },
  {
    qualification: 'A-Levels',
    institution: 'Trinity School Sixth Form, Newbury',
    period: '2022-2024',
    details: 'Computer Science - A, Mathematics - A, Extended Project Qualification - A, History - B',
  },
    {
    qualification: 'GCSEs',
    institution: 'Trinity School, Newbury',
    period: '2017-2022',
    details: 'Grades 9988888887',
  },
];

export const education = contentValue('education', defaultEducation);
