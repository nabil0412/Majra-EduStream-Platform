import * as streamRepo from '../repositories/stream.repository';

export const getUpcomingStreams = async () => {
  return streamRepo.findUpcomingStreams();
};

export const getStreamById = async (id: string) => {
  const stream = await streamRepo.findStreamById(id);
  if (!stream) {
    throw new Error('Stream not found');
  }
  return stream;
};
