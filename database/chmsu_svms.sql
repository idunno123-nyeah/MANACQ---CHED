-- ============================================================================
-- Carlos Hilado Memorial State University (CHMSU) — Talisay (Main) Campus
-- Student Violation Management System (SVMS)
-- MySQL / MariaDB Database Schema & Seed Script
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `chmsu_svms`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `chmsu_svms`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `incident_reports`;
DROP TABLE IF EXISTS `appeals`;
DROP TABLE IF EXISTS `violations`;
DROP TABLE IF EXISTS `students`;
DROP TABLE IF EXISTS `offenses`;
DROP TABLE IF EXISTS `sanctions`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `roles`;
DROP TABLE IF EXISTS `activity_logs`;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. Students
CREATE TABLE `students` (
  `id` VARCHAR(64) NOT NULL,
  `studentId` CHAR(8) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `college` VARCHAR(100) NULL,
  `course` VARCHAR(150) NOT NULL,
  `section` VARCHAR(50) NOT NULL,
  `year` VARCHAR(30) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `address` TEXT NOT NULL,
  `guardianName` VARCHAR(150) NULL,
  `guardianPhone` VARCHAR(40) NULL,
  `clearanceStatus` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_students_studentId` (`studentId`),
  KEY `idx_students_college` (`college`),
  KEY `idx_students_clearance` (`clearanceStatus`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Violations
CREATE TABLE `violations` (
  `id` VARCHAR(64) NOT NULL,
  `studentId` VARCHAR(64) NOT NULL,
  `studentName` VARCHAR(150) NOT NULL,
  `studentNo` CHAR(8) NOT NULL,
  `offense` VARCHAR(255) NOT NULL,
  `offenseCategory` VARCHAR(40) NOT NULL,
  `status` VARCHAR(50) NOT NULL,
  `date` VARCHAR(30) NOT NULL,
  `time` VARCHAR(30) NOT NULL,
  `location` VARCHAR(150) NOT NULL,
  `recordedBy` VARCHAR(150) NOT NULL,
  `notes` TEXT NULL,
  `proofBasis` VARCHAR(150) NULL,
  `proofReference` VARCHAR(200) NULL,
  `sanction` VARCHAR(150) NULL,
  `ruleSection` VARCHAR(150) NOT NULL,
  `completionDate` VARCHAR(40) NULL,
  `completionVerifier` VARCHAR(150) NULL,
  `completionNotes` TEXT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_violations_studentId` (`studentId`),
  KEY `idx_violations_studentNo` (`studentNo`),
  KEY `idx_violations_status_date` (`status`, `date`),
  KEY `idx_violations_category` (`offenseCategory`),
  CONSTRAINT `fk_violations_student`
    FOREIGN KEY (`studentId`) REFERENCES `students` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Appeals
CREATE TABLE `appeals` (
  `id` VARCHAR(64) NOT NULL,
  `violationId` VARCHAR(64) NOT NULL,
  `studentId` VARCHAR(64) NOT NULL,
  `studentName` VARCHAR(150) NOT NULL,
  `submittedAt` VARCHAR(50) NOT NULL,
  `reason` VARCHAR(255) NOT NULL,
  `details` TEXT NOT NULL,
  `attachment` VARCHAR(255) NULL,
  `status` VARCHAR(60) NOT NULL,
  `filedWithin48Hours` TINYINT(1) NULL,
  `escalationNotes` TEXT NULL,
  `decision` VARCHAR(40) NULL,
  `decisionReason` TEXT NULL,
  `decidedAt` VARCHAR(50) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_appeals_violationId` (`violationId`),
  KEY `idx_appeals_studentId` (`studentId`),
  KEY `idx_appeals_status` (`status`),
  CONSTRAINT `fk_appeals_violation`
    FOREIGN KEY (`violationId`) REFERENCES `violations` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_appeals_student`
    FOREIGN KEY (`studentId`) REFERENCES `students` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Offenses
CREATE TABLE `offenses` (
  `id` VARCHAR(64) NOT NULL,
  `handbookNo` INT NULL,
  `name` VARCHAR(255) NOT NULL,
  `category` VARCHAR(40) NOT NULL,
  `nature` VARCHAR(40) NULL,
  `description` TEXT NOT NULL,
  `isDefault` TINYINT(1) NOT NULL DEFAULT 0,
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_offenses_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Sanctions
CREATE TABLE `sanctions` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `description` TEXT NOT NULL,
  `duration` VARCHAR(100) NULL,
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Users
CREATE TABLE `users` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` VARCHAR(80) NOT NULL,
  `status` VARCHAR(40) NOT NULL,
  `lastLogin` VARCHAR(50) NOT NULL,
  `createdAt` VARCHAR(50) NOT NULL,
  `phone` VARCHAR(40) NULL,
  `department` VARCHAR(150) NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Roles
CREATE TABLE `roles` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `description` TEXT NOT NULL,
  `permissionsJson` LONGTEXT NOT NULL,
  `userCount` INT NOT NULL DEFAULT 0,
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Activity Logs
CREATE TABLE `activity_logs` (
  `seq` BIGINT NOT NULL AUTO_INCREMENT,
  `id` VARCHAR(64) NOT NULL,
  `user` VARCHAR(150) NOT NULL,
  `action` TEXT NOT NULL,
  `time` VARCHAR(50) NOT NULL,
  `type` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_activity_logs_seq` (`seq`),
  KEY `idx_activity_logs_type` (`type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Student Incident Reports (2-Stage OSAS Verification Queue)
CREATE TABLE `incident_reports` (
  `id` VARCHAR(64) NOT NULL,
  `reporterStudentId` VARCHAR(64) NOT NULL,
  `reporterName` VARCHAR(150) NOT NULL,
  `reporterStudentNo` CHAR(8) NOT NULL,
  `incidentType` TEXT NULL,
  `category` VARCHAR(40) NOT NULL,
  `incidentDate` VARCHAR(30) NOT NULL,
  `incidentTime` VARCHAR(30) NOT NULL,
  `location` VARCHAR(150) NOT NULL,
  `reportedStudentNo` CHAR(8) NULL,
  `involvedPerson` VARCHAR(255) NOT NULL,
  `remedySought` VARCHAR(500) NULL,
  `proofBasis` VARCHAR(150) NULL,
  `proofReference` VARCHAR(200) NULL,
  `witness` VARCHAR(150) NULL,
  `description` TEXT NOT NULL,
  `status` VARCHAR(60) NOT NULL,
  `reviewedBy` VARCHAR(150) NULL,
  `notificationDate` VARCHAR(30) NULL,
  `meetingDate` VARCHAR(30) NULL,
  `promissoryAgreementNotes` TEXT NULL,
  `preliminaryInquiryDate` VARCHAR(30) NULL,
  `writtenNoticeDate` VARCHAR(30) NULL,
  `hearingDate` VARCHAR(30) NULL,
  `hearingFindings` TEXT NULL,
  `resolutionNotes` TEXT NULL,
  `convertedViolationId` VARCHAR(255) NULL,
  `submittedAt` VARCHAR(50) NOT NULL,
  `updatedAt` VARCHAR(50) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_incidents_reporter` (`reporterStudentId`),
  KEY `idx_incidents_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Official CHMSU SVMS MySQL / MariaDB Seed Data
-- ============================================================================


-- Table: students (12 rows)
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('1', '20221048', 'Andrea M. Reyes', 'BS Civil Engineering', 'BSCE 3A', '3rd Year', 'andrea.reyes@chmsu.edu.ph', '+63 917 624 1058', 'Talisay City, Negros Occidental', 'Active Hold', 'COENG');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('2', '20210831', 'Miguel Luis Santos', 'BS Business Administration', 'BSBA 4B', '4th Year', 'miguel.santos@chmsu.edu.ph', '+63 918 315 7742', 'Bacolod City, Negros Occidental', 'Active Hold', 'CBMA');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('3', '20231167', 'Jasmine C. Flores', 'BS Psychology', 'BSP 2A', '2nd Year', 'jasmine.flores@chmsu.edu.ph', '+63 905 884 2019', 'Silay City, Negros Occidental', 'Cleared', 'CAS');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('4', '20220990', 'Rafael D. Mendoza', 'BS Hospitality Management', 'BSHM 3C', '3rd Year', 'rafael.mendoza@chmsu.edu.ph', '+63 927 440 6813', 'Talisay City, Negros Occidental', 'Active Hold', 'CBMA');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('5', '20241284', 'Sofia Marie Villanueva', 'Bachelor of Secondary Education', 'BSED 1B', '1st Year', 'sofia.villanueva@chmsu.edu.ph', '+63 916 728 4105', 'Victorias City, Negros Occidental', 'Active Hold', 'COED');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('6', '20231173', 'Nathaniel P. Cruz', 'BS Accountancy', 'BSA 2C', '2nd Year', 'nathaniel.cruz@chmsu.edu.ph', '+63 917 335 8812', 'Murcia, Negros Occidental', 'Active Hold', 'CBMA');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('7', '20221011', 'Alyssa Mae Torres', 'BS Industrial Technology', 'BSINDT 3B', '3rd Year', 'alyssa.torres@chmsu.edu.ph', '+63 908 612 7740', 'Bago City, Negros Occidental', 'Active Hold', 'CIT');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('8', '20210799', 'Gabriel A. Lim', 'BS Mechanical Engineering', 'BSME 4A', '4th Year', 'gabriel.lim@chmsu.edu.ph', '+63 927 104 3389', 'Talisay City, Negros Occidental', 'Active Hold', 'COENG');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('9', '20230426', 'John Cholo Tijing Pineda', 'BS Information Systems', 'BSIS 3A', '3rd Year', 'johncholo.pineda@chmsu.edu.ph', '+63 917 842 3019', 'Talisay City, Negros Occidental', 'Cleared', 'CIT');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('10', '20240519', 'Camille Anne V. Gonzaga', 'Bachelor of Elementary Education', 'BEED 1A', '1st Year', 'camille.gonzaga@chmsu.edu.ph', '+63 915 490 2218', 'Silay City, Negros Occidental', 'Cleared', 'COED');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('11', '20220384', 'Christian Jude R. Montelibano', 'BS Electrical Engineering', 'BSEE 3B', '3rd Year', 'christian.montelibano@chmsu.edu.ph', '+63 919 603 8841', 'Bacolod City, Negros Occidental', 'Active Hold', 'COENG');
INSERT INTO `students` (`id`, `studentId`, `name`, `course`, `section`, `year`, `email`, `phone`, `address`, `clearanceStatus`, `college`) VALUES ('12', '20230892', 'Patricia Mae L. Lacson', 'BA English Language Studies', 'BAELS 2B', '2nd Year', 'patricia.lacson@chmsu.edu.ph', '+63 928 771 5409', 'Talisay City, Negros Occidental', 'Cleared', 'CAS');

-- Table: violations (42 rows)
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0148', '1', 'Andrea M. Reyes', '20221048', 'Improper uniform', 'Minor', 'pending', '2025-05-23', '09:15', 'Main Gate & Security Post', 'Jose Garcia', 'Student reported without the prescribed CHMSU college uniform.', NULL, 'Article II — Dress Code Policy', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0121', '1', 'Andrea M. Reyes', '20221048', 'Excessive tardiness', 'Minor', 'cleared', '2025-03-18', '08:10', 'ETG Building', 'Roberto Navarro', NULL, 'Written warning', 'Article III — Attendance and Tardiness', '2025-03-21', 'Mr. Jose Garcia', 'Written acknowledgment received and filed with OSAS.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2024-0089', '1', 'Andrea M. Reyes', '20221048', 'Failure to wear university ID', 'Minor', 'deleted', '2024-11-08', '07:40', 'Main Gate & Security Post', 'Jose Garcia', NULL, NULL, 'Article I — Student Rights and Responsibilities', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0147', '2', 'Miguel Luis Santos', '20210831', 'Academic dishonesty', 'Major', 'pending', '2025-05-22', '13:30', 'ETG Building', 'Jose Garcia', NULL, 'Suspension', 'Article IV — Academic Integrity', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0146', '3', 'Jasmine C. Flores', '20231167', 'Excessive absences', 'Minor', 'cleared', '2025-05-21', '10:00', 'ETG Building', 'Roberto Navarro', NULL, 'Mandatory guidance counseling', 'Article III — Attendance and Tardiness', '2025-05-27', 'Mr. Roberto Navarro', NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0145', '4', 'Rafael D. Mendoza', '20220990', 'Disruptive behavior', 'Major', 'cleared', '2025-05-20', '14:45', 'University Gymnasium & Cultural Center', 'Jose Garcia', NULL, 'Community service', 'Article V — Misconduct and Sanctions', '2025-05-30', 'Mr. Jose Garcia', 'Ten service hours verified by OSAS.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0144', '2', 'Miguel Luis Santos', '20210831', 'Unauthorized off-campus activity', 'Major', 'pending', '2025-05-16', '16:20', 'University Gymnasium & Cultural Center', 'Jose Garcia', NULL, NULL, 'Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0143', '3', 'Jasmine C. Flores', '20231167', 'Inappropriate online conduct', 'Minor', 'cleared', '2025-05-13', '11:15', 'ETG Building', 'Roberto Navarro', NULL, 'Written warning', 'Article VI — Social Media and Online Conduct', '2025-05-15', 'Mr. Roberto Navarro', NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0142', '4', 'Rafael D. Mendoza', '20220990', 'Damage to university property', 'Major', 'pending', '2025-05-09', '15:05', 'Industrial Technology & Machine Shop Complex', 'Jose Garcia', NULL, 'Community service', 'Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0141', '1', 'Andrea M. Reyes', '20221048', 'Unauthorized absence', 'Minor', 'cleared', '2025-05-05', '09:50', 'University Gymnasium & Cultural Center', 'Roberto Navarro', NULL, 'Mandatory guidance counseling', 'Article III — Attendance and Tardiness', '2025-05-08', 'Mr. Roberto Navarro', NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0169', '5', 'Sofia Marie Villanueva', '20241284', 'Damage to university property', 'Major', 'cleared', '2025-03-30', '15:40', 'Industrial Technology & Machine Shop Complex', 'Jose Garcia', 'Reckless handling of workshop tool cabinet resulting in shattered glass panel and bent lock mechanism.', 'Community service', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', '2025-04-01', 'Mr. Jose Garcia', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0168', '8', 'Gabriel A. Lim', '20210799', 'Unauthorized absence', 'Minor', 'cleared', '2025-02-28', '13:10', 'University Gymnasium & Cultural Center', 'Roberto Navarro', 'Unexcused absence from mandatory college-wide engineering safety assembly at the University Gymnasium.', 'Mandatory guidance counseling', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-03-02', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0167', '7', 'Alyssa Mae Torres', '20221011', 'Academic dishonesty', 'Major', 'cleared', '2025-04-28', '10:30', 'ETG Building', 'Jose Garcia', 'Submitted identical CAD project files copied from another section''s workstation repository.', 'Suspension', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article IV — Academic Integrity', '2025-04-30', 'Mr. Jose Garcia', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0166', '6', 'Nathaniel P. Cruz', '20231173', 'Inappropriate online conduct', 'Minor', 'pending', '2025-03-12', '09:25', 'Research, Innovation, and Extension (RIE) Hub', 'Roberto Navarro', 'Disrupted seminar session at the RIE Hub Innovation Hall by playing loud audio and refusing to vacate reserved seating.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0165', '5', 'Sofia Marie Villanueva', '20241284', 'Inappropriate online conduct', 'Minor', 'cleared', '2025-01-12', '11:05', 'College of Education Building', 'Roberto Navarro', 'Entered COED Demonstration Room wearing civilian graphic shirt on a prescribed uniform day.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-01-14', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0164', '8', 'Gabriel A. Lim', '20210799', 'Physical assault or serious threat', 'Major', 'pending', '2025-05-02', '14:20', 'ETG Building', 'Jose Garcia', 'Pushed and verbally threatened a fellow engineering student outside ETG 2nd Floor corridor. | Witness(es): 2 class officers', 'Suspension', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0163', '7', 'Alyssa Mae Torres', '20221011', 'Disruptive behavior', 'Major', 'cleared', '2025-04-11', '13:50', 'Administration Building & OSAS Office', 'Jose Garcia', 'Raised voice and showed disrespect toward front-desk personnel during clearance inquiry at the Administration Building.', 'Community service', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', '2025-04-13', 'Mr. Jose Garcia', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0162', '6', 'Nathaniel P. Cruz', '20231173', 'Unauthorized absence', 'Minor', 'cleared', '2025-03-25', '08:45', 'ETG Building', 'Roberto Navarro', 'Exceeded allowable unexcused absences in Financial Accounting II; referred by CBMA faculty for guidance intervention.', 'Mandatory guidance counseling', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-03-27', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0161', '5', 'Sofia Marie Villanueva', '20241284', 'Academic dishonesty', 'Major', 'pending', '2025-02-20', '10:10', 'College of Education Building', 'Jose Garcia', 'Plagiarized major portions of a submitted curriculum development paper without attribution.', 'Suspension', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article IV — Academic Integrity', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0160', '8', 'Gabriel A. Lim', '20210799', 'Excessive tardiness', 'Minor', 'cleared', '2025-01-29', '08:20', 'College of Engineering Building & Labs', 'Roberto Navarro', 'Repeatedly arrived 25+ minutes late for 8:00 AM Thermodynamics laboratory class.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-01-31', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0159', '7', 'Alyssa Mae Torres', '20221011', 'Possession of prohibited substances', 'Major', 'pending', '2025-04-19', '16:05', 'Main Gate & Security Post', 'Jose Garcia', 'Routine bag inspection at Talisay Main Gate uncovered prohibited alcoholic beverage container inside backpack. | Confiscated Evidence: 1x sealed flask', 'Suspension', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0158', '6', 'Nathaniel P. Cruz', '20231173', 'Disruptive behavior', 'Major', 'pending', '2025-04-04', '12:40', 'Student Center / Canteen', 'Jose Garcia', 'Engaged in loud table-banging and disorderly conduct during peak lunch hour at the University Canteen.', NULL, 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0157', '5', 'Sofia Marie Villanueva', '20241284', 'Disruptive behavior', 'Major', 'cleared', '2025-03-08', '15:15', 'Main Gate & Security Post', 'Jose Garcia', 'Refused to present bag for mandatory security inspection and argued with guard on duty at Main Gate.', 'Community service', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', '2025-03-10', 'Mr. Jose Garcia', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0156', '8', 'Gabriel A. Lim', '20210799', 'Improper uniform', 'Minor', 'cleared', '2025-02-07', '07:55', 'Main Gate & Security Post', 'Roberto Navarro', 'Entered campus wearing ripped denim jeans instead of prescribed CHMSU college uniform trousers.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-02-09', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0155', '7', 'Alyssa Mae Torres', '20221011', 'Failure to wear university ID', 'Minor', 'cleared', '2025-01-17', '07:35', 'Main Gate & Security Post', 'Roberto Navarro', 'Failed to display official 8-digit university ID card upon entry at the Talisay Main Gate turnstile.', 'Dismissed on appeal', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-01-20', 'Mr. Jose Garcia', 'Violation dismissed following approved appeal APL-2025-001.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0154', '6', 'Nathaniel P. Cruz', '20231173', 'Excessive tardiness', 'Minor', 'cleared', '2025-03-14', '08:25', 'University Library (Talisay)', 'Roberto Navarro', 'Arrived late for scheduled library research orientation session required for CBMA sophomores.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-03-16', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0153', '5', 'Sofia Marie Villanueva', '20241284', 'Physical assault or serious threat', 'Major', 'pending', '2025-03-02', '17:10', 'University Gymnasium & Cultural Center', 'Jose Garcia', 'Involved in a physical altercation during intramural basketball qualifiers at the University Gymnasium.', 'Suspension', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0152', '8', 'Gabriel A. Lim', '20210799', 'Academic dishonesty', 'Major', 'pending', '2025-02-15', '11:30', 'University Library (Talisay)', 'Jose Garcia', 'Caught using unauthorized mobile messaging to share quiz answers inside the Library Digital Commons.', 'Suspension', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article IV — Academic Integrity', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0151', '7', 'Alyssa Mae Torres', '20221011', 'Improper uniform', 'Minor', 'cleared', '2025-02-03', '08:05', 'Student Center / Canteen', 'Roberto Navarro', 'Wearing unapproved open-toe sandals and non-prescribed shirt inside the Student Pavilion.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-02-05', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0150', '6', 'Nathaniel P. Cruz', '20231173', 'Disruptive behavior', 'Major', 'pending', '2025-01-22', '14:05', 'College of Engineering Building & Labs', 'Jose Garcia', 'Entered an ongoing engineering lecture room uninvited and caused a disturbance.', 'Community service', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0149', '5', 'Sofia Marie Villanueva', '20241284', 'Failure to wear university ID', 'Minor', 'cleared', '2025-01-10', '07:50', 'Main Gate & Security Post', 'Roberto Navarro', 'Presented unvalidated prior-semester ID card at Main Gate security checkpoint.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-01-12', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0180', '11', 'Christian Jude R. Montelibano', '20220384', 'Non-compliance with workshop/lab PPE', 'Minor', 'pending', '2025-11-14', '09:20', 'College of Engineering Building & Labs', 'Mr. Roberto Navarro (Machine Shop / Lab Custodian)', 'Entered Electrical Machines Laboratory without insulated safety footwear and prescribed lab coat. | Witness(es): Engr. D. Villanueva', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0179', '7', 'Alyssa Mae Torres', '20221011', 'Smoking or vaping inside campus premises', 'Major', 'pending', '2025-11-06', '16:15', 'Student Center / Canteen', 'Mr. Jose Garcia (OSAS Student Discipline Officer)', 'Caught using an electronic vape device behind the Student Pavilion annex. | Confiscated Evidence: 1x black pod vape unit | Witness(es): SG M. Dela Cruz', 'Community service', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0178', '12', 'Patricia Mae L. Lacson', '20230892', 'Failure to wear university ID', 'Minor', 'cleared', '2025-10-24', '07:45', 'Main Gate & Security Post', 'Mr. Roberto Navarro (Campus Security Officer)', 'Entered Main Gate pedestrian lane without wearing validated 1st Semester ID lanyard; student presented digital COR.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-10-26', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0177', '6', 'Nathaniel P. Cruz', '20231173', 'Academic dishonesty', 'Major', 'pending', '2025-10-15', '13:40', 'ETG Building', 'Mr. Jose Garcia (Faculty Referral)', 'Found accessing unauthorized accounting formula sheets during midterm departmental exam in ETG Room 302. | Confiscated Evidence: 2x handwritten index cards', 'Mandatory guidance counseling', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article IV — Academic Integrity', NULL, NULL, NULL);
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0176', '10', 'Camille Anne V. Gonzaga', '20240519', 'Improper uniform', 'Minor', 'cleared', '2025-09-29', '08:10', 'College of Education Building', 'Mr. Roberto Navarro (Campus Security Officer)', 'Reported wearing non-prescribed footwear during regular Wednesday uniform day at COED Lecture Hall.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-10-01', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0175', '11', 'Christian Jude R. Montelibano', '20220384', 'Disruptive behavior', 'Major', 'cleared', '2025-09-12', '14:50', 'Research, Innovation, and Extension (RIE) Hub', 'Mr. Jose Garcia (OSAS Student Discipline Officer)', 'Loud altercation and unauthorized use of RIE Hub conference room equipment during an ongoing research colloquium.', 'Community service', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', '2025-09-14', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0174', '9', 'John Cholo Tijing Pineda', '20230426', 'Failure to wear university ID', 'Minor', 'cleared', '2025-08-26', '08:05', 'Main Gate & Security Post', 'Mr. Roberto Navarro (Campus Security Officer)', 'Left physical ID card at home during morning gate inspection; student promptly complied with written undertaking at OSAS.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-08-28', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0173', '4', 'Rafael D. Mendoza', '20220990', 'Smoking or vaping inside campus premises', 'Major', 'cleared', '2025-08-14', '17:05', 'University Gymnasium & Cultural Center', 'Mr. Jose Garcia (OSAS Student Discipline Officer)', 'Reported vaping near the Gymnasium bleachers after FOSTER Week orientation rehearsal. | Confiscated Evidence: Disposable vape pen', 'Community service', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article V — Misconduct and Sanctions', '2025-08-16', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0172', '2', 'Miguel Luis Santos', '20210831', 'Excessive tardiness', 'Minor', 'cleared', '2025-07-18', '08:35', 'Administration Building & OSAS Office', 'Mr. Roberto Navarro (OSAS Staff)', 'Arrived 35 minutes late for scheduled mandatory midyear OSAS leadership and conduct briefing.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-07-20', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0171', '7', 'Alyssa Mae Torres', '20221011', 'Non-compliance with workshop/lab PPE', 'Minor', 'cleared', '2025-06-20', '10:15', 'Industrial Technology & Machine Shop Complex', 'Mr. Roberto Navarro (Machine Shop / Lab Custodian)', 'Operating lathe station without safety goggles during midyear shop practicum. | Witness(es): Prof. A. Gamboa', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-06-22', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');
INSERT INTO `violations` (`id`, `studentId`, `studentName`, `studentNo`, `offense`, `offenseCategory`, `status`, `date`, `time`, `location`, `recordedBy`, `notes`, `sanction`, `ruleSection`, `completionDate`, `completionVerifier`, `completionNotes`) VALUES ('VIO-2025-0170', '12', 'Patricia Mae L. Lacson', '20230892', 'Excessive tardiness', 'Minor', 'cleared', '2025-12-03', '08:25', 'College of Education Building', 'Mr. Roberto Navarro (Faculty Referral)', 'Fourth consecutive late arrival recorded in morning general education lecture.', 'Written warning', 'CHMSU Student Handbook (2020 Rev. Ed.), Page 68+ — Article III — Attendance and Tardiness', '2025-12-05', 'Mr. Roberto Navarro', 'Completion evidence reviewed and verified for the OSAS audit trail.');

-- Table: appeals (7 rows)
INSERT INTO `appeals` (`id`, `violationId`, `studentId`, `studentName`, `submittedAt`, `reason`, `details`, `attachment`, `status`, `decision`, `decisionReason`, `decidedAt`) VALUES ('APL-2025-004', 'VIO-2025-0147', '2', 'Miguel Luis Santos', '2025-05-23', 'Relevant circumstances were not included', 'The submitted work was part of an approved study group. I am requesting review of the supporting class instructions.', 'course-instructions.pdf', 'Under Review', NULL, NULL, NULL);
INSERT INTO `appeals` (`id`, `violationId`, `studentId`, `studentName`, `submittedAt`, `reason`, `details`, `attachment`, `status`, `decision`, `decisionReason`, `decidedAt`) VALUES ('APL-2025-003', 'VIO-2025-0148', '1', 'Andrea M. Reyes', '2025-05-24', 'Medical exception', 'I was wearing the approved alternate uniform because of a documented medical accommodation from the University Clinic.', 'clinic-certificate.pdf', 'Submitted', NULL, NULL, NULL);
INSERT INTO `appeals` (`id`, `violationId`, `studentId`, `studentName`, `submittedAt`, `reason`, `details`, `attachment`, `status`, `decision`, `decisionReason`, `decidedAt`) VALUES ('APL-2025-002', 'VIO-2025-0121', '1', 'Andrea M. Reyes', '2025-03-19', 'Incorrect arrival record', 'The class attendance sheet was corrected by the instructor.', NULL, 'Decided', 'Modified', 'Instructor documentation confirmed one occurrence was entered incorrectly. The record remains, but the sanction was reduced to a written warning.', '2025-03-20');
INSERT INTO `appeals` (`id`, `violationId`, `studentId`, `studentName`, `submittedAt`, `reason`, `details`, `attachment`, `status`, `decision`, `decisionReason`, `decidedAt`) VALUES ('APL-2025-007', 'VIO-2025-0164', '8', 'Gabriel A. Lim', '2025-05-04', 'Self-defense evidence was not reviewed', 'The classroom incident followed repeated threats. Two classmates provided written statements that I would like the OSAS Discipline Committee to consider.', 'witness-statements.pdf', 'Submitted', NULL, NULL, NULL);
INSERT INTO `appeals` (`id`, `violationId`, `studentId`, `studentName`, `submittedAt`, `reason`, `details`, `attachment`, `status`, `decision`, `decisionReason`, `decidedAt`) VALUES ('APL-2025-006', 'VIO-2025-0159', '7', 'Alyssa Mae Torres', '2025-04-21', 'Item was incorrectly attributed', 'The prohibited item was found near my bag but did not belong to me. Main Gate camera footage may clarify ownership.', NULL, 'Under Review', NULL, NULL, NULL);
INSERT INTO `appeals` (`id`, `violationId`, `studentId`, `studentName`, `submittedAt`, `reason`, `details`, `attachment`, `status`, `decision`, `decisionReason`, `decidedAt`) VALUES ('APL-2025-005', 'VIO-2025-0157', '5', 'Sofia Marie Villanueva', '2025-03-10', 'Sanction duration was disproportionate', 'I accept responsibility but requested consideration of the circumstances and my prior clean record.', NULL, 'Decided', 'Modified', 'The offense remains substantiated. The service requirement was reduced after review of the student''s prior record and faculty statement.', '2025-03-13');
INSERT INTO `appeals` (`id`, `violationId`, `studentId`, `studentName`, `submittedAt`, `reason`, `details`, `attachment`, `status`, `decision`, `decisionReason`, `decidedAt`) VALUES ('APL-2025-001', 'VIO-2025-0155', '7', 'Alyssa Mae Torres', '2025-01-18', 'Temporary ID was presented', 'A temporary identification slip had been issued by the University Registrar on the same morning.', 'temporary-id-slip.pdf', 'Decided', 'Dismissed', 'Registrar records verified that a valid temporary ID was issued before the gate inspection. The violation is dismissed.', '2025-01-20');

-- Table: offenses (49 official CHMSU Handbook rows)
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-001', 1, 'Leaving/entering the room without permission from the instructor while the class is going on', 'Minor', 'Academic', 'Handbook Minor Offense #1 — Unauthorized entry or exit during active classroom instruction.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-002', 2, 'Loitering, intentionally disturbing classes by shouting, chanting, talking aloud, or singing in corridors', 'Minor', 'Academic', 'Handbook Minor Offense #2 — Creating corridor noise or loitering that disrupts ongoing classes.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-003', 3, 'Text, messaging, and gaming on cell phones during class hours', 'Minor', 'Academic', 'Handbook Minor Offense #3 — Unauthorized mobile phone texting, messaging, or gaming during class.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-004', 4, 'Sitting on the steps/stairways', 'Minor', 'Administrative', 'Handbook Minor Offense #4 — Sitting on building steps or stairways obstructing foot traffic.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-005', 5, 'Gambling within the school premises', 'Minor', 'Administrative', 'Handbook Minor Offense #5 — Engaging in any form of gambling within university grounds.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-006', 6, 'Unauthorized selling of tickets or initiating/participating in fundraising campaigns without prior approval', 'Minor', 'Administrative', 'Handbook Minor Offense #6 — Ticket selling or fundraising without prior authorization from designated school authorities.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-007', 7, 'Posting printed materials in the school without the approval of the school officials', 'Minor', 'Administrative', 'Handbook Minor Offense #7 — Posting flyers, posters, or notices on campus without official clearance.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-008', 8, 'Unauthorized or illegitimate use of classrooms, halls, and laboratories outside of class sessions', 'Minor', 'Administrative', 'Handbook Minor Offense #8 — Using classrooms, halls, or labs outside scheduled curricular or instructional sessions without permission.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-009', 9, 'Oral announcements, campaigns, and propaganda in classrooms/halls/labs without OSA Director approval', 'Minor', 'Administrative', 'Handbook Minor Offense #9 — Conducting announcements, campaigns, or propaganda outside class sessions without OSA Director permission.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-010', 10, 'Violating the regulative signs (e.g., No smoking, No sitting on the stairway, proper waste disposal, Silence)', 'Minor', 'Administrative', 'Handbook Minor Offense #10 — Disregarding posted campus signs including No smoking, waste disposal, energy conservation, No loitering, and Silence.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-011', 11, 'Public display of intimacy', 'Minor', 'Personal', 'Handbook Minor Offense #11 — Inappropriate public display of physical intimacy on university premises.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-012', 12, 'Sitting on the tables and armchairs of classrooms, halls, and laboratories', 'Minor', 'Administrative', 'Handbook Minor Offense #12 — Improperly sitting on classroom, hall, or laboratory tables and armchairs.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-013', 13, 'Violation of dress code regulation during washday', 'Minor', 'Administrative', 'Handbook Minor Offense #13 — Non-compliance with prescribed CHMSU dress code regulations during washday or uniform days.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-014', 14, 'Failure to claim confiscated ID within one day', 'Minor', 'Administrative', 'Handbook Minor Offense #14 — Failing to claim a confiscated university ID card from OSAS within one (1) day.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-015', 15, 'Wearing earrings of male and multiple earrings of female', 'Minor', 'Administrative', 'Handbook Minor Offense #15 — Non-compliance with university grooming rules regarding earrings.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-016', 16, 'Loud colored hair', 'Minor', 'Administrative', 'Handbook Minor Offense #16 — Sporting bright or non-standard hair colors prohibited by university grooming guidelines.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-017', 17, 'Deliberate blocking of stairways and doors', 'Minor', 'Administrative', 'Handbook Minor Offense #17 — Intentionally obstructing stairways, hallways, or exits.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-018', 18, 'Refusal to undergo drug testing', 'Minor', 'Administrative', 'Handbook Minor Offense #18 — Refusing mandatory institutional drug testing when required.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-019', 19, 'Violence and physical assault/injury caused by fighting inside/outside the school campus', 'Major', 'Personal', 'Handbook Major Offense #19 — Engaging in physical violence, assault, or fighting inside or outside campus.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-020', 20, 'Cheating during examinations, test, or quiz', 'Major', 'Academic', 'Handbook Major Offense #20 — Any form of academic dishonesty or cheating during exams, tests, or quizzes.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-021', 21, 'Disrespecting or molesting faculty members by ridiculing, mocking, or instigating a quarrel', 'Major', 'Personal', 'Handbook Major Offense #21 — Ridiculing, mocking, harassing, or instigating quarrels with faculty members.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-022', 22, 'Preventing or threatening students, faculty, or school authorities from entering campus or discharging duties', 'Major', 'Personal', 'Handbook Major Offense #22 — Intimidating or blocking campus entry, class attendance, or official duties.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-023', 23, 'Bribery in any form (giving gifts to teachers or school officials to obtain favors)', 'Major', 'Academic', 'Handbook Major Offense #23 — Offering gifts, money, or favors to teachers, officials, or personnel to influence decisions.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-024', 24, 'Possession and distribution of banned articles detrimental to the school community', 'Major', 'Administrative', 'Handbook Major Offense #24 — Possessing or distributing prohibited articles damaging to the social, moral, spiritual, or political life of the community.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-025', 25, 'Scandalous or immoral conduct inside and outside the school premises (acts of lasciviousness)', 'Major', 'Personal', 'Handbook Major Offense #25 — Engaging in scandalous, immoral, or lascivious acts on or off campus.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-026', 26, 'Sexual harassment in any form (R.A. 7877)', 'Major', 'Personal', 'Handbook Major Offense #26 — Sexual harassment as defined under Republic Act No. 7877 (Anti-Sexual Harassment Act).', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-027', 27, 'Slander/Libel (defamatory, slanderous, and libelous statements against students, faculty, or staff)', 'Major', 'Personal', 'Handbook Major Offense #27 — Uttering or publishing defamatory statements against any member of the university community.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-028', 28, 'Gossiping or rumor-mongering with malicious intention of destroying another person''s reputation', 'Major', 'Personal', 'Handbook Major Offense #28 — Maliciously spreading rumors intended to damage another person''s dignity or reputation.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-029', 29, 'Stealing monetary or material goods, personal belongings, or school property', 'Major', 'Personal', 'Handbook Major Offense #29 — Theft of money, belongings, or school property from the university or affiliated individuals.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-030', 30, 'Gross and deliberate discourtesy to any school official, faculty member, or person in authority', 'Major', 'Personal', 'Handbook Major Offense #30 — Blatant disrespect or defiance toward university officials, faculty, or security/staff.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-031', 31, 'Rape and attempted rape', 'Major', 'Personal', 'Handbook Major Offense #31 — Commission or attempted commission of sexual assault/rape.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-032', 32, 'Swindling, fraud, and issuance of a bouncing check to any member of the school community', 'Major', 'Personal', 'Handbook Major Offense #32 — Financial fraud, swindling, or issuing unfunded checks to students, staff, or the university.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-033', 33, 'Hazing or inflicting physical or mental harm and illicit initiation for admission to organizations', 'Major', 'Personal', 'Handbook Major Offense #33 — Participating in or conspiring in hazing or any initiation act that injures, degrades, or humiliates.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-034', 34, 'Forcible and/or unauthorized entry into the school premises', 'Major', 'Administrative', 'Handbook Major Offense #34 — Trespassing or forcing entry into campus buildings, gates, or restricted areas.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-035', 35, 'Bringing of liquors and/or entering the school in a drunken state', 'Major', 'Administrative', 'Handbook Major Offense #35 — Bringing alcoholic beverages onto campus or entering university premises while intoxicated.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-036', 36, 'Processing, selling, using, or taking prohibited drugs, intoxicating liquor, or chemicals within the campus', 'Major', 'Administrative', 'Handbook Major Offense #36 — Possession, sale, processing, or use of illegal drugs, liquor, or prohibited chemicals on campus.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-037', 37, 'Joining, instigating, or leading rallies, demonstrations, and unapproved group actions creating disorder', 'Major', 'Administrative', 'Handbook Major Offense #37 — Organizing or joining unapproved campus rallies or group actions that cause disorder.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-038', 38, 'Posting, distributing, or circulating leaflets/materials instigating subversion or campus chaos', 'Major', 'Administrative', 'Handbook Major Offense #38 — Circulating printed materials that instigate subversion or cause chaos in the school.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-039', 39, 'Carrying deadly and dangerous weapons, including explosives and incendiary materials within premises', 'Major', 'Administrative', 'Handbook Major Offense #39 — Bringing knives, firearms, explosives, or any deadly weapon onto university grounds.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-040', 40, 'Forcibly asking money from anybody or extortion', 'Major', 'Personal', 'Handbook Major Offense #40 — Extorting or coercing money or valuables from any individual.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-041', 41, 'Forging, falsifying, or tampering school records, documents, or credentials', 'Major', 'Academic', 'Handbook Major Offense #41 — Falsifying or tampering with official records, IDs, grades, or furnishing false official information.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-042', 42, 'Forging signatures of authorities', 'Major', 'Academic', 'Handbook Major Offense #42 — Forging the signature of any faculty member, officer, dean, or school official.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-043', 43, 'Misbehavior or misconduct endangering health, safety, or welfare of individuals on school premises', 'Major', 'Personal', 'Handbook Major Offense #43 — Any misconduct that endangers campus health/safety (including reckless property damage) or student welfare.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-044', 44, 'Bullying (Cyberbullying or excessive teasing/taunting that degrades or humiliates another person)', 'Major', 'Personal', 'Handbook Major Offense #44 — (i) Cyberbullying via ICT to threaten, intimidate, or humiliate; (ii) Excessive teasing or taunting.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-045', 45, 'Malversation of funds of a class, group, organization, or the student government', 'Major', 'Administrative', 'Handbook Major Offense #45 — Misappropriation or misuse of class, organization, or student government funds.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-046', 46, 'Violating the right to confidentiality and/or security of another person''s records or credentials', 'Major', 'Administrative', 'Handbook Major Offense #46 — Unauthorized access, disclosure, or breach of confidentiality of records or credentials.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-047', 47, 'Viewing and reading objects, pictures, and literature that are pornographic', 'Major', 'Personal', 'Handbook Major Offense #47 — Viewing, possessing, or reading pornographic materials on campus.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-048', 48, 'Entering into an unauthorized contract or financial transaction representing or using the name of the school', 'Major', 'Administrative', 'Handbook Major Offense #48 — Signing contracts or transactions with outside parties using CHMSU''s name without authorization.', 1, 1);
INSERT INTO `offenses` (`id`, `handbookNo`, `name`, `category`, `nature`, `description`, `isDefault`, `isActive`) VALUES ('OFF-049', 49, 'Tampering of fire extinguisher, fire alarm, and other emergency devices', 'Major', 'Administrative', 'Handbook Major Offense #49 — Misusing, damaging, or tampering with fire extinguishers, fire alarms, or safety equipment.', 1, 1);

-- Table: sanctions (6 official CHMSU Handbook rows)
INSERT INTO `sanctions` (`id`, `name`, `description`, `duration`, `isActive`) VALUES ('1', 'Verbal warning / written reprimand with community service', '1st Offense (Minor) — Verbal warning or written reprimand recorded in the student''s official file, paired with supervised community service.', '1st Offense (Minor)', 1);
INSERT INTO `sanctions` (`id`, `name`, `description`, `duration`, `isActive`) VALUES ('2', 'Suspension — Minor Offense (2 days)', '2nd Offense (Minor) — Temporary exclusion from attending classes for 2 school days (within 20% prescribed school days limit), recorded in the student''s official file.', '2 days', 1);
INSERT INTO `sanctions` (`id`, `name`, `description`, `duration`, `isActive`) VALUES ('3', 'Suspension — Major Offense (5 days)', 'Major / Serious Offense — Temporary exclusion from attending classes for 5 school days (not to exceed 20% of prescribed school days), recorded in the student''s file via SGDT.', '5 days', 1);
INSERT INTO `sanctions` (`id`, `name`, `description`, `duration`, `isActive`) VALUES ('4', 'Dismissal / Expulsion (Subject to CHED Approval)', '3rd Offense (Major) — Extreme administrative sanction debarring the student from public and private schools; requires official approval of CHED.', 'Permanent (CHED Approval)', 1);
INSERT INTO `sanctions` (`id`, `name`, `description`, `duration`, `isActive`) VALUES ('5', 'Administrative Fine / Restitution', 'Monetary fine or material restitution imposed depending on the kind of offense committed (e.g., property damage or tampering with emergency equipment).', 'Per offense assessment', 1);
INSERT INTO `sanctions` (`id`, `name`, `description`, `duration`, `isActive`) VALUES ('6', 'Counseling, Arbitration & Amicable Settlement', 'Restorative remedy sought prior to formal sanctions through OSAS counseling, mediation, and promissory agreement to restore human dignity.', '1–2 sessions', 1);

-- Table: users (8 rows)
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`, `status`, `lastLogin`, `createdAt`, `phone`, `department`) VALUES ('U001', 'Dr. Maria Lourdes Santos', 'admin@chmsu.edu.ph', 'admin123', 'System Administrator', 'active', 'Today, 2:21 AM', '2024-06-03', '09171234567', 'Office of Student Affairs and Services (OSAS)');
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`, `status`, `lastLogin`, `createdAt`, `phone`, `department`) VALUES ('U002', 'Mr. Jose Garcia', 'officer@chmsu.edu.ph', 'officer123', 'OSAS Discipline Officer', 'active', 'Today, 8:15 AM', '2024-06-10', '09182345678', 'Office of Student Affairs and Services (OSAS)');
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`, `status`, `lastLogin`, `createdAt`, `phone`, `department`) VALUES ('U006', 'Andrea M. Reyes', 'andrea.reyes@chmsu.edu.ph', 'student123', 'Student', 'active', 'Today, 1:10 AM', '2025-06-01', '+63 917 624 1058', 'College of Computer Studies');
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`, `status`, `lastLogin`, `createdAt`, `phone`, `department`) VALUES ('U005', 'Dr. Ricardo Reyes', 'ricardo.reyes@chmsu.edu.ph', 'officer123', 'OSAS Discipline Officer', 'inactive', 'Sep 28, 2026', '2024-08-22', '09215678901', 'Office of Student Affairs and Services (OSAS)');
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`, `status`, `lastLogin`, `createdAt`, `phone`, `department`) VALUES ('U007', 'Sofia Marie Villanueva', 'sofia.villanueva@chmsu.edu.ph', 'student123', 'Student', 'active', 'May 29, 2025', '2025-01-06', '+63 916 728 4105', 'College of Computer Studies');
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`, `status`, `lastLogin`, `createdAt`, `phone`, `department`) VALUES ('U008', 'Nathaniel P. Cruz', 'nathaniel.cruz@chmsu.edu.ph', 'student123', 'Student', 'active', 'May 27, 2025', '2024-08-12', '+63 917 335 8812', 'College of Business Management and Accountancy');
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`, `status`, `lastLogin`, `createdAt`, `phone`, `department`) VALUES ('U009', 'Alyssa Mae Torres', 'alyssa.torres@chmsu.edu.ph', 'student123', 'Student', 'active', 'May 25, 2025', '2023-08-07', '+63 908 612 7740', 'College of Industrial Technology');
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`, `status`, `lastLogin`, `createdAt`, `phone`, `department`) VALUES ('U010', 'Gabriel A. Lim', 'gabriel.lim@chmsu.edu.ph', 'student123', 'Student', 'inactive', 'May 10, 2025', '2022-08-15', '+63 927 104 3389', 'College of Engineering');

-- Table: roles (3 rows — strictly 3 end-user roles)
INSERT INTO `roles` (`id`, `name`, `description`, `permissionsJson`, `userCount`, `isActive`) VALUES ('R001', 'System Administrator', 'Full access to all CHMSU SVMS modules and configuration.', '["Dashboard","Violation Entry","Violation Records","Students Directory","Incident Reports","Reports","Appeals","Offenses","Sanctions","Disciplinary Policies","Users Management"]', 1, 1);
INSERT INTO `roles` (`id`, `name`, `description`, `permissionsJson`, `userCount`, `isActive`) VALUES ('R002', 'OSAS Discipline Officer', 'Manages violations, offenses, sanctions, and student clearance.', '["Dashboard","Violation Entry","Violation Records","Students Directory","Incident Reports","Reports","Appeals","Offenses","Sanctions","Disciplinary Policies"]', 2, 1);
INSERT INTO `roles` (`id`, `name`, `description`, `permissionsJson`, `userCount`, `isActive`) VALUES ('R005', 'Student', 'Self-service access to personal violations, sanctions, clearance, appeals, and policies.', '["My Violations","Disciplinary Policies"]', 5, 1);

-- Table: incident_reports (1 row)
INSERT INTO `incident_reports` (`id`, `reporterStudentId`, `reporterName`, `reporterStudentNo`, `incidentType`, `category`, `incidentDate`, `incidentTime`, `location`, `involvedPerson`, `proofBasis`, `proofReference`, `witness`, `description`, `status`, `reviewedBy`, `resolutionNotes`, `convertedViolationId`, `submittedAt`, `updatedAt`) VALUES ('INC-2026-001', '1', 'Andrea M. Reyes', '20221048', 'Smoking or vaping inside campus premises', 'Major', '2026-02-18', '14:25', 'Student Center / Canteen', 'Unidentified student wearing dark hoodie near canteen entrance', 'Campus CCTV Timestamp Reference', 'Canteen Cam #2 — 14:20 to 14:30', 'Canteen Cashier (Ms. L. Ramos)', 'Observed vaping inside the covered dining area near the west exit despite posted campus signage.', 'Pending Verification', NULL, NULL, NULL, '2026-02-18', NULL);

-- Table: activity_logs (29 rows)
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1', 'Dr. Maria Lourdes Santos', 'Recorded violation for Andrea M. Reyes (VIO-2025-0148)', '2026-10-18 08:45 AM', 'violation');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-2', 'Mr. Jose Garcia', 'Applied sanction: Written warning to Andrea M. Reyes', '2026-10-17 02:20 PM', 'sanction');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-3', 'Dr. Ricardo Reyes', 'Added offense: Unauthorized off-campus activity', '2026-10-17 10:05 AM', 'offense');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-4', 'Mr. Jose Garcia', 'Recorded violation for Miguel Luis Santos (VIO-2025-0147)', '2026-10-16 09:30 AM', 'violation');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-5', 'Ms. Anna Cruz', 'Generated PDF report for Rafael D. Mendoza', '2026-10-15 03:15 PM', 'report');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-6', 'Dr. Maria Lourdes Santos', 'Created user account: Ms. Anna Cruz (staff@chmsu.edu.ph)', '2026-10-15 11:00 AM', 'user');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-7', 'Dr. Maria Lourdes Santos', 'Deleted violation record VIO-2024-0089 (Failure to wear university ID)', '2026-10-15 11:30 AM', 'delete');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-8', 'Mr. Jose Garcia', 'Sent email notification to miguel.santos@chmsu.edu.ph', '2026-10-15 10:15 AM', 'email');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795025836514-qa0b', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-18 02:17 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795027296834-1mi6', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-18 02:41 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795027494672-7xd2', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-18 02:44 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795029649651-r84g', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-18 03:20 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795121459218-bk64', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-19 04:50 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795283132494-airm', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-21 01:45 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795284203979-btxu', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-21 02:03 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795284296708-4rul', 'Andrea M. Reyes', 'Logged in to CHMSU SVMS', '2026-11-21 02:04 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795284319290-4mxx', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-21 02:05 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795285347583-c101', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-21 02:22 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795366856723-7t9r', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-22 01:00 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795367455367-c36n', 'Andrea M. Reyes', 'Logged in to CHMSU SVMS', '2026-11-22 01:10 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795368119319-lvpt', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-22 01:21 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795368160353-7amp', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-22 01:22 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795368595989-20bh', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-22 01:29 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795368884671-kalg', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-22 01:34 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795371421188-x7b8', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-22 02:17 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795454524506-i26g', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-23 01:22 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795455500039-f72r', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-23 01:38 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795457023732-tqwc', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-23 02:03 AM', 'login');
INSERT INTO `activity_logs` (`id`, `user`, `action`, `time`, `type`) VALUES ('LOG-1795458082363-79p5', 'Dr. Maria Lourdes Santos', 'Logged in to CHMSU SVMS', '2026-11-23 02:21 AM', 'login');
