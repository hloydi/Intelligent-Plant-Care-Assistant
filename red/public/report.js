function renderReport(container, result) {
  const r = result.report
  container.replaceChildren()
  const rows = [
    ['Предположительно', r.plant || 'Вид не определён'],
    ['Состояние', r.appearance],
    ['На что обратить внимание', r.concerns],
    ['Освещение', r.light],
    ['Полив', r.watering],
    ['Микроклимат', result.reading ? result.reading + '. ' + (r.air || '') : 'Свежих замеров нет. ИИ оценил только фото.']
  ]
  for (const [label, text] of rows) {
    if (!text) continue
    const row = document.createElement('div')
    const title = document.createElement('div')
    title.style.cssText = 'font-size:13px;font-weight:600;color:#517360;margin:12px 0 2px'
    title.textContent = label
    row.style.cssText = 'font-weight:400;overflow-wrap:anywhere'
    row.append(title, document.createTextNode(text))
    container.append(row)
  }
}
