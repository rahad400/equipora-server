import express from 'express';
import cors from 'cors';
    
// http://localhost:8000
const app = express()
app.use(cors())
app.use(express.json())
const port = 8000

app.get('/', (req, res) => {
  res.send('  Hello equipora-server!')
})

app.listen(port, () => {
  console.log(`Server is running on port ${port}`)
})