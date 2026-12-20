import React, { useCallback, useEffect, useState } from 'react';
import { adminApi, College, Course } from '../services/adminApi';

export const AcademicRegistryPage: React.FC = () => {
  const [colleges, setColleges] = useState<College[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCollegeCode, setSelectedCollegeCode] = useState<string>('');
  const [newCollegeId, setNewCollegeId] = useState<string>('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadRegistry = useCallback(async () => {
    setError(null);
    try {
      const [colRes, courseRes] = await Promise.all([
        adminApi.getColleges(),
        adminApi.getCourses(selectedCollegeCode || undefined),
      ]);
      setColleges(colRes.colleges);
      setCourses(courseRes.courses);
      if (!newCollegeId && colRes.colleges.length > 0) {
        setNewCollegeId(colRes.colleges[0].college_id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load NDMU registry.');
    }
  }, [selectedCollegeCode, newCollegeId]);

  useEffect(() => {
    loadRegistry();
  }, [loadRegistry]);

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollegeId || !newCourseCode.trim() || !newCourseTitle.trim()) return;
    setError(null);
    try {
      await adminApi.createCourse({
        college_id: newCollegeId,
        course_code: newCourseCode.trim(),
        course_title: newCourseTitle.trim(),
      });
      setNewCourseCode('');
      setNewCourseTitle('');
      await loadRegistry();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not create course.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>NDMU Academic Registry</h2>
          <p>Manage Notre Dame of Marbel University colleges (CEAC, CAS, CBGA, CED, CHS) and courses.</p>
        </div>
      </div>

      {error ? <div className="alert-error">{error}</div> : null}

      <div className="card">
        <h3 className="card-title">Add Departmental Course</h3>
        <form className="form-row" onSubmit={handleAddCourse}>
          <select
            className="input"
            value={newCollegeId}
            onChange={(e) => setNewCollegeId(e.target.value)}
          >
            {colleges.map((c) => (
              <option key={c.college_id} value={c.college_id}>
                {c.college_code} — {c.college_name}
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Course Code (e.g. CS 305)"
            value={newCourseCode}
            onChange={(e) => setNewCourseCode(e.target.value)}
          />
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder="Course Title (e.g. Software Engineering)"
            value={newCourseTitle}
            onChange={(e) => setNewCourseTitle(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            Add Course
          </button>
        </form>
      </div>

      <div className="card">
        <h3 className="card-title">Official Colleges & Courses ({courses.length})</h3>
        <div className="chip-row">
          <button
            type="button"
            className={`chip ${selectedCollegeCode === '' ? 'active' : ''}`}
            onClick={() => setSelectedCollegeCode('')}
          >
            All Colleges
          </button>
          {colleges.map((c) => (
            <button
              key={c.college_id}
              type="button"
              className={`chip ${selectedCollegeCode === c.college_code ? 'active' : ''}`}
              onClick={() => setSelectedCollegeCode(c.college_code)}
            >
              {c.college_code}
            </button>
          ))}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>College</th>
                <th>Course Code</th>
                <th>Course Title</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((course) => (
                <tr key={course.course_id}>
                  <td>
                    <span className="badge badge-green">{course.college_code}</span>
                  </td>
                  <td>
                    <strong>{course.course_code}</strong>
                  </td>
                  <td>{course.course_title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
