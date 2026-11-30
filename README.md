# 🪙 Gold-Fund
### Gold Fund Management System

A web-based management system for handling gold fund customers, financial transactions, and account balances.

Gold-Fund provides a centralized interface for managing customer information and tracking financial activities such as deposits, withdrawals, and gold trading transactions.

---

## ✨ Features

### 👥 Customer Management
- Register new customers
- View customer information
- Edit customer details
- Track customer transaction history

### 💰 Transaction Management
- Record deposits
- Record withdrawals
- Register gold trading transactions
- Manage transaction records
- Track customer balances

### 📊 Dashboard & Reports
- View financial summaries
- Monitor customer balances
- Review transaction history
- Access management statistics

### 📁 Excel Import
- Import customer and transaction data from Excel files
- Support legacy data migration

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Language | TypeScript |
| Build Tool | Vite |
| Backend | Python |
| Backend Framework | Django |
| API | Django REST Framework |
| Database | SQLite (local development) |

---

## 📂 Project Structure

```text
Gold-Fund/
│
├── backend/
│   ├── config/
│   ├── funds/
│   │   ├── management/
│   │   └── migrations/
│   ├── manage.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── App.tsx
│   │   └── api.ts
│   ├── package.json
│   └── vite.config.ts
│
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have installed:

- Python
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/yaldashz/gold-fund.git
cd gold-fund
```

### 2. Backend Setup

```bash
cd backend

python -m venv .venv
```

Activate the virtual environment:

**Windows:**

```cmd
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Run database migrations:

```bash
python manage.py migrate
```

Start the backend server:

```bash
python manage.py runserver
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend development server will be available at:

```text
http://localhost:5173
```

---

## 🔐 Security

- Environment variables should be configured locally.
- Database files and customer data must not be committed to the repository.
- Never commit passwords, API keys, or secret credentials.

---

## 🗺️ Roadmap

- [ ] Improve dashboard analytics
- [ ] Enhance transaction management
- [ ] Expand reporting capabilities
- [ ] Improve user experience and interface
- [ ] Add automated tests

---

## 👩‍💻 Developer

**Yalda Shamsizadeh**

GitHub: [@yaldashz](https://github.com/yaldashz)

---

<p align="center">
  Built with ❤️ for better gold fund management.
</p>
