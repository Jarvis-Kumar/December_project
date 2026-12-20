
export const generateTimelineExport = (
    timeline: any[],
    format: 'XML' | 'FCPXML'
): string => {
    return `<?xml version="1.0" encoding="UTF-8"?>
<timeline format="${format}">
    ${timeline.map(clip => `<clip id="${clip.id}" start="${clip.startTime}" end="${clip.endTime}" src="${clip.sourceUrl}" />`).join('\n    ')}
</timeline>`;
};
