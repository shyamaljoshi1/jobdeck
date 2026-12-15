import './brand.css'

// Reference the favicon's paths directly so the three sizes share one drawing.
export default function JobdeckMark({ moving = false }) {
  return <svg className={moving ? 'jobdeck-mark moving' : 'jobdeck-mark'}
    viewBox="0 0 40 40" fill="currentColor" aria-hidden="true" focusable="false">
    <use href="./jobdeck.svg#back"/>
    <use href="./jobdeck.svg#card"/>
    <use href="./jobdeck.svg#hook"/>
  </svg>
}
