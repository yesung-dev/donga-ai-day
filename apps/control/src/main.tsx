import "@arena/graphics/styles.css"
import { createRoot } from "react-dom/client"
import { App } from "./App"
import "./control.css"

const root = document.getElementById("root")
if (root) createRoot(root).render(<App />)
