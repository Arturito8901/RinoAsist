-- 001: índices para las consultas de reportes, deserción y pase de lista.
-- Idempotente: se puede ejecutar varias veces sin efecto.

-- Historial de asistencia por alumno (dashboard del alumno, deserción, reportes)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_RegistrosAsistencia_Alumno' AND object_id = OBJECT_ID('dbo.RegistrosAsistencia'))
    CREATE NONCLUSTERED INDEX IX_RegistrosAsistencia_Alumno
        ON dbo.RegistrosAsistencia (alumno_id) INCLUDE (sesion_id, estatus, justificada);

-- Lista de alumnos de una clase (uq_alumno_asignacion empieza por alumno_id y no sirve para esto)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Inscripciones_Asignacion' AND object_id = OBJECT_ID('dbo.Inscripciones'))
    CREATE NONCLUSTERED INDEX IX_Inscripciones_Asignacion
        ON dbo.Inscripciones (asignacion_id) INCLUDE (alumno_id, estatus);

-- Asignaciones por periodo y por grupo (catálogos del admin, cambio de semestre)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_AsignacionesDocentes_Periodo_Grupo' AND object_id = OBJECT_ID('dbo.AsignacionesDocentes'))
    CREATE NONCLUSTERED INDEX IX_AsignacionesDocentes_Periodo_Grupo
        ON dbo.AsignacionesDocentes (periodo_id, grupo_id) INCLUDE (docente_id, materia_id);

-- token_hash ya tiene índice único por su restricción UNIQUE; éste lo duplicaba
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_TokensAsistencia_Hash' AND object_id = OBJECT_ID('dbo.TokensAsistencia'))
    DROP INDEX IX_TokensAsistencia_Hash ON dbo.TokensAsistencia;
