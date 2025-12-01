import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotesService } from './notes.service';
import { Note, NoteDocument } from './infra/schemas/note.schema';
import { Model } from 'mongoose';

describe('NotesService', () => {
  let service: NotesService;
  let model: Model<NoteDocument>;

  const mockNote = {
    _id: 'note123',
    conversationId: 'conv123',
    authorUserId: 'user123',
    body: 'Test note',
    createdAt: new Date(),
    save: jest.fn().mockResolvedValue(true),
  };

  const mockNoteModel = {
    create: jest.fn(),
    find: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotesService,
        {
          provide: getModelToken(Note.name),
          useValue: mockNoteModel,
        },
      ],
    }).compile();

    service = module.get<NotesService>(NotesService);
    model = module.get<Model<NoteDocument>>(getModelToken(Note.name));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create and save note', async () => {
      const conversationId = 'conv123';
      const authorUserId = 'user123';
      const body = 'Test note';

      const newNote = {
        ...mockNote,
        save: jest.fn().mockResolvedValue(mockNote),
      };

      mockNoteModel.create = jest.fn().mockReturnValue(newNote);

      const result = await service.create(conversationId, authorUserId, body);

      expect(mockNoteModel.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  describe('findByConversation', () => {
    it('should return notes for conversation sorted by createdAt desc', async () => {
      const conversationId = 'conv123';
      const notes = [mockNote];

      mockNoteModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(notes),
        }),
      });

      const result = await service.findByConversation(conversationId);

      expect(result).toEqual(notes);
      expect(mockNoteModel.find).toHaveBeenCalled();
    });

    it('should return empty array when no notes found', async () => {
      const conversationId = 'conv123';

      mockNoteModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      });

      const result = await service.findByConversation(conversationId);

      expect(result).toEqual([]);
    });
  });
});

