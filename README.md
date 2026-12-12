\# LabMart – Laboratory Procurement Management System



LabMart is a web-based application designed to manage laboratory product procurement in educational institutions.



\## Features



\- Role-based access for Admin, HOD, Faculty, and Lab Assistant.

\- Product catalog and inventory management.

\- Purchase request creation and tracking.

\- HOD approval or rejection of purchase requests.

\- Admin approval or rejection workflow.

\- Dashboard for managing procurement activities.



\## Technology Stack



\- \*\*Frontend:\*\* React, Vite, CSS, Lucide React

\- \*\*Backend:\*\* Python, Flask, Flask-JWT-Extended

\- \*\*Database:\*\* SQLite, Flask-SQLAlchemy



\## Project Structure



```text

LabMart/

├── backend/

│   ├── app.py

│   ├── config.py

│   ├── models.py

│   └── requirements.txt

├── frontend/

│   ├── src/

│   ├── package.json

│   └── vite.config.js

├── .gitignore

├── README.md

└── requirements.txt

```



\## Run Locally



\### Backend Setup



```powershell

cd backend

python -m venv venv

.\\venv\\Scripts\\Activate.ps1

pip install -r requirements.txt

python app.py

```



\### Frontend Setup



Open a second terminal:



```powershell

cd frontend

npm install

npm run dev

```



Open the local URL displayed by Vite in your browser.



\## Important



\- Keep API secrets and environment variables private.

\- The local SQLite database is excluded from the GitHub repository.

\- Configure your own environment variables before running the application.

