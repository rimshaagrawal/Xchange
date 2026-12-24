import { useState } from 'react';
import { ArrowRight, Check, Radio, Upload, Video } from 'lucide-react';
import { Avatar, Badge, Button, Card } from '@/components';
import { students, type Student } from '@/data/mock';

export function AvailableTutorsForDoubt({
  tag,
  onConnect,
}: {
  tag: string;
  onConnect: (student: Student) => void;
}) {
  const matched = students.filter((s) =>
    s.skills.some((skill) => skill.toLowerCase().includes(tag.toLowerCase().split(' ')[0])),
  );
  const list = matched.length > 0 ? matched : students.slice(0, 2);

  return (
    <div className="doubt-tutors-strip">
      <div className="doubt-tutors-head">
        <span><Radio size={12} /> Available tutors for <strong>{tag}</strong></span>
        <small>{list.length} ready now</small>
      </div>
      <div className="doubt-tutors-row">
        {list.map((tutor) => (
          <div className="doubt-tutor-chip" key={tutor.id}>
            <Avatar initials={tutor.initials} tone={tutor.accent} size="sm" />
            <div>
              <strong>{tutor.name}</strong>
              <span>{tutor.availability}</span>
            </div>
            <Button size="sm" variant="soft" onClick={() => onConnect(tutor)}>
              Ask <ArrowRight size={12} />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShortVideoDoubtRecorder() {
  const [videoName, setVideoName] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [recording, setRecording] = useState(false);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoName(file.name);
    setVideoUrl(URL.createObjectURL(file));
    setRecording(false);
  };

  const simulateRecord = () => {
    if (recording) {
      setRecording(false);
      setVideoName('doubt-clip-0:32.webm (demo)');
    } else {
      setRecording(true);
      setVideoUrl('');
    }
  };

  return (
    <Card className="video-doubt-box">
      <div className="video-doubt-head">
        <Video size={16} />
        <div>
          <strong>Explain with a short video (max 60s)</strong>
          <span>Record your screen/question or upload an MP4/WebM clip.</span>
        </div>
      </div>
      {videoUrl && <video src={videoUrl} controls className="intro-video-player" />}
      <div className="video-doubt-actions">
        <Button size="sm" variant={recording ? 'primary' : 'outline'} onClick={simulateRecord}>
          <Radio size={13} /> {recording ? 'Stop recording' : 'Record clip'}
        </Button>
        <label className="upload-video-btn compact">
          <Upload size={13} />
          <span>Upload video</span>
          <input type="file" accept="video/mp4,video/webm" onChange={handleUpload} hidden />
        </label>
        {videoName && <small className="saved-inline"><Check size={12} /> {videoName}</small>}
      </div>
    </Card>
  );
}
