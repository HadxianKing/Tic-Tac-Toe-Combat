# Tic-Tac-Toe-Combat

3D UFC-style fighting game in browser using React Three Fiber. Features character movement with realistic animations, training mode with target dummy, and virtual controls for mobile.

## Tech Stack

### Frontend
- React + Vite
- @react-three/fiber - React renderer for Three.js
- @react-three/drei - Useful helpers for R3F
- @react-three/cannon - Physics engine wrapper
- Three.js - 3D graphics library
- cannon-es - Physics simulation

### Backend
- Express - Web framework
- PostgreSQL (Neon) - Database
- Drizzle ORM - TypeScript ORM

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- PostgreSQL database (or Neon account)

### Installation

1. Clone the repository
```bash
git clone https://github.com/HadxianKing/Tic-Tac-Toe-Combat.git
cd Tic-Tac-Toe-Combat
```

2. Install frontend dependencies
```bash
cd client
npm install
```

3. Install backend dependencies
```bash
cd ../server
npm install
```

4. Setup environment variables
```bash
cd server
cp .env.example .env
# Edit .env with your database credentials
```

### Adding the 3D Model

**IMPORTANT**: You need to add the Soldier.glb file to use the fighter character.

1. Obtain a Soldier.glb model with the following animations:
   - Idle
   - Walk
   - Run
   - TPose

2. Place the file at: `client/public/models/Soldier.glb`

You can find free 3D models with animations at:
- [Mixamo](https://www.mixamo.com/) - Free character models and animations
- [Sketchfab](https://sketchfab.com/) - Community 3D models
- [Ready Player Me](https://readyplayer.me/) - Custom avatar creation

### Running the Application

#### Development Mode

1. Start the backend server:
```bash
cd server
npm run dev
```
The server will run on http://localhost:3001

2. In a new terminal, start the frontend:
```bash
cd client
npm run dev
```
The app will run on http://localhost:5173

#### Database Setup

1. Create a PostgreSQL database (or use Neon)

2. Update the DATABASE_URL in server/.env

3. Generate and run migrations:
```bash
cd server
npm run db:generate
npm run db:push
```

## Features

### Implemented
- ✅ 3D Fighter character with GLB model support
- ✅ Physics-based movement (sphere collider, 85kg mass)
- ✅ Fighting game controls:
  - Always faces target
  - W/S - Forward/Backward movement (X-axis)
  - A/D - Strafe left/right (Y-axis)
- ✅ Animation system (Idle, Walk, Run, TPose)
- ✅ Training mode with target dummy
- ✅ Backend API structure
- ✅ Database schema for player stats and matches

### Planned Features
- Combat moves (punches, kicks, combos)
- AI-powered technique analysis
- Multiplayer support
- Mobile virtual controls
- Advanced combo system

## Controls

- **W** - Move Forward
- **S** - Move Backward
- **A** - Strafe Left
- **D** - Strafe Right
- **Mouse** - Rotate camera (using OrbitControls)

The character automatically faces the target dummy at all times.

## Project Structure

```
Tic-Tac-Toe-Combat/
├── client/                 # Frontend React application
│   ├── public/
│   │   └── models/        # 3D models (add Soldier.glb here)
│   ├── src/
│   │   ├── components/    # React components
│   │   │   ├── Fighter.jsx
│   │   │   ├── Scene.jsx
│   │   │   ├── Ground.jsx
│   │   │   └── TargetDummy.jsx
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
├── server/                # Backend Express server
│   ├── db/               # Database configuration
│   │   ├── index.js
│   │   └── schema.js
│   ├── index.js
│   └── package.json
└── README.md
```

## License

ISC
