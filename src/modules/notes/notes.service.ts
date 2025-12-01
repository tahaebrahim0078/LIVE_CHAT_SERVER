import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Note, NoteDocument } from './infra/schemas/note.schema';

@Injectable()
export class NotesService {
  constructor(
    @InjectModel(Note.name) private noteModel: Model<NoteDocument>,
  ) {}

  async create(
    conversationId: string,
    authorUserId: string,
    body: string,
  ): Promise<NoteDocument> {
    const note = new this.noteModel({
      conversationId: new Types.ObjectId(conversationId),
      authorUserId: new Types.ObjectId(authorUserId),
      body,
      createdAt: new Date(),
    });

    return note.save();
  }

  async findByConversation(conversationId: string): Promise<NoteDocument[]> {
    return this.noteModel
      .find({ conversationId: new Types.ObjectId(conversationId) })
      .sort({ createdAt: -1 })
      .exec();
  }
}

