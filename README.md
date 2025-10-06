# Invoice Processing System

A full-stack invoice processing application built with Next.js (frontend) and Flask (backend).

## Prerequisites

- Node.js 18+ and npm
- Python 3.8+

## Installation & Setup

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure OpenAI API key:
   - Open `config.env` in the backend directory
   - Replace `your_openai_api_key_here` with your actual OpenAI API key
   - Save the file

5. Set up the SQLite database:
   ```bash
   python database_setup.py
   ```

6. Run the Flask server:
   ```bash
   python app.py
   ```

   The backend will be available at `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

   The frontend will be available at `http://localhost:3000`

## Running the Application

1. **Terminal 1** - Start the backend:
   ```bash
   cd backend
   source venv/bin/activate
   python app.py
   ```

2. **Terminal 2** - Start the frontend:
   ```bash
   cd frontend
   npm run dev
   ```

3. Open your browser and navigate to `http://localhost:3000`