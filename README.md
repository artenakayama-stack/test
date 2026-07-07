# 勤怠管理システム（Attendance System）

## 目的

Webブラウザから社員の勤怠打刻を行い、出勤・退勤データを管理できるシンプルなシステムを作成します。

## 設計概要

### 1. アーキテクチャ

- フロントエンド: `public/index.html`, `public/styles.css`, `public/app.js`
- バックエンド: `server.js`
- データベース: SQLite (`attendance.db`)
- 通信: REST API

### 2. 機能

- 従業員一覧表示
- 出勤打刻
- 退勤打刻
- 当日の勤怠履歴表示
- これまでの勤怠記録一覧の取得

### 3. データモデル

#### employees
- `id` INTEGER PRIMARY KEY
- `name` TEXT

#### attendance_records
- `id` INTEGER PRIMARY KEY
- `employee_id` INTEGER
- `type` TEXT (`clock_in` または `clock_out`)
- `timestamp` TEXT

### 4. API

- `GET /api/employees`
  - 従業員一覧を返す
- `GET /api/attendance?employeeId=...`
  - 指定従業員の勤怠記録を返す
- `POST /api/attendance/clock-in`
  - 出勤打刻
- `POST /api/attendance/clock-out`
  - 退勤打刻

### 5. 実行手順

1. `npm install`
2. `npm start`
3. ブラウザで `http://127.0.0.1:3000` にアクセス

## 今後の発展案

- 管理者ログイン機能
- 休暇申請機能
- カレンダー表示
- CSVエクスポート
- 月次勤務時間集計
