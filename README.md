How to Run the Bloodbridge Application
Welcome! Here is how to run the Bloodbridge application on your computer.

Prerequisites
You must have Node.js installed on your system. This will also install npm (Node Package Manager).

Step-by-Step Instructions
Unzip the Folder: Unzip the bloodbridge.zip file. This will create a bloodbridge folder containing all the project files (like server.js, package.json, etc.).

Open a Terminal: Open your command prompt or terminal and navigate into the folder you just unzipped.

Example (your path will be different):

Bash

C:\Users\username>cd C:\Users\username\Downloads\bloodbridge
Install Dependencies: This project needs libraries like express and sqlite3 to run. The package.json file lists them. Run this command to install them:

Bash

npm install
This will read package.json and create a new node_modules folder with all the required code.

Run the Backend Server: Now you can start the server.

Bash

node server.js
You should see a message in your terminal:

Initializing database...
Database schema and mock data loaded.
Hashing passwords...
Passwords successfully hashed and updated in DB.
Bloodbridge server running at http://localhost:3000
Leave this terminal window open. It is your running backend.

Open the Frontend: In your web browser (like Chrome or Firefox), open the frontend-connected.html file.

File -> Open File...

Navigate to your bloodbridge folder and select frontend-connected.html.

The application will now be running live in your browser!