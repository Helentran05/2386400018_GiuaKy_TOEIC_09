import { createFileRoute } from "@tanstack/react-router"
import App from "../toeic/App"
import "../toeic/figma.css"

export const Route = createFileRoute("/toeic")({
  component: App,
})
