CREATE DATABASE IF NOT EXISTS smartfix CHARACTER SET utf8mb4;
USE smartfix;
CREATE TABLE users(
 id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL, email VARCHAR(120) NOT NULL UNIQUE,
 pass VARCHAR(255) NOT NULL, role ENUM('student','staff','maintenance','admin') NOT NULL DEFAULT 'student',
 block VARCHAR(20) DEFAULT NULL, phone VARCHAR(20) DEFAULT NULL, active TINYINT(1) DEFAULT 1,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE rooms(
 id INT AUTO_INCREMENT PRIMARY KEY, code VARCHAR(30) NOT NULL UNIQUE, name VARCHAR(80) NOT NULL,
 block VARCHAR(20) NOT NULL, floor VARCHAR(10) DEFAULT NULL);
CREATE TABLE tickets(
 id INT AUTO_INCREMENT PRIMARY KEY, ref VARCHAR(20) NOT NULL UNIQUE, room_id INT NOT NULL, user_id INT NOT NULL,
 category VARCHAR(30) NOT NULL, priority ENUM('Low','Normal','Urgent') DEFAULT 'Normal', description TEXT,
 photo VARCHAR(80) DEFAULT NULL, after_photo VARCHAR(80) DEFAULT NULL, remark VARCHAR(255) DEFAULT NULL,
 status ENUM('Open','Assigned','In Progress','Resolved') DEFAULT 'Open', assigned_to INT DEFAULT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, assigned_at DATETIME DEFAULT NULL, resolved_at DATETIME DEFAULT NULL,
 FOREIGN KEY(room_id) REFERENCES rooms(id) ON DELETE CASCADE, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(assigned_to) REFERENCES users(id) ON DELETE SET NULL);
CREATE TABLE room_checks(
 id INT AUTO_INCREMENT PRIMARY KEY, room_id INT NOT NULL, staff_id INT NOT NULL,
 result ENUM('Clean','Needs cleaning') NOT NULL, note VARCHAR(255) DEFAULT NULL, checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(room_id) REFERENCES rooms(id) ON DELETE CASCADE, FOREIGN KEY(staff_id) REFERENCES users(id) ON DELETE CASCADE);
-- Demo logins (password for all: password)
INSERT INTO users(name,email,pass,role,block) VALUES
('Admin','admin@smartfix.test','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','admin',NULL),
('Ravi (Maintenance)','ravi@smartfix.test','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','maintenance','A'),
('Meena (Maintenance)','meena@smartfix.test','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','maintenance','B'),
('Demo Student','student@smartfix.test','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','student',NULL);
INSERT INTO rooms(code,name,block,floor) VALUES
('A-101','Classroom A101','A','1'),('A-102','Classroom A102','A','1'),('A-LAB1','Computer Lab 1','A','2'),
('B-201','Classroom B201','B','2'),('B-WR1','Washroom B1','B','1'),('LIB-1','Library Hall','B','0');
