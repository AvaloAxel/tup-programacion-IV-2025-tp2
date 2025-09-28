import express from "express";
import mysql from "mysql2/promise";
const port = 3001;

const app = express();
app.use(express.json());

// Conexion a base de datos
const db = await mysql.createConnection({
  host: process.env.DB_HOST, // Dominio (url) de db
  user: process.env.DB_USER, // Usuario
  password: process.env.DB_PASS, // Contraseña
  database: process.env.DB_NAME, // Esquema
});

app.listen(3001, () => {
  console.log("Servidor escuchando en http://localhost:3001");
});
app.post("/calculos", (req, res) => {
  const { base, altura } = req.body;

  // Validación

  if (!base || !altura || base <= 0 || altura <= 0) {
    return res.status(400).json({ ok: false, msg: "base y altura deben ser > 0" });
  }

  const perimetro = 2 * (base + altura);
  const superficie = base * altura;
  const resultado= db.execute("INSERT INTO ejercicio_1( base, altura, perimetro, superficie ) VALUES (?,?,?,?)", [base, altura, perimetro, superficie]);

    res.status(201).json({ success: true, data: {id: resultado.insertId, base, altura, perimetro, superficie} });
 
});
app.get("/calculos",async (req, res) => {
  const [rows] = await db.execute("SELECT * FROM ejercicio_1");
  //console.log("rows", rows);
  res.json({ success: true, data: rows })
});
