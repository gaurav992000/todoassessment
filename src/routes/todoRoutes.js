const express = require('express');
const Todo = require('../models/Todo');
const auth = require('../middleware/auth');

const router = express.Router();

// Create a new todo
router.post('/', auth, async (req, res) => {
  try {
    const todo = new Todo({
      ...req.body,
      user: req.user._id
    });
    await todo.save();
    res.status(201).json(todo);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get all todos for the logged-in user
router.get('/', auth, async (req, res) => {
  try {
    const todos = await Todo.find({ user: req.user._id });
    res.json(todos);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update a todo
router.patch('/:id', auth, async (req, res) => {
  try {
    const todo = await Todo.findOne({ _id: req.params.id, user: req.user._id });
    if (!todo) {
      return res.status(404).json({ message: 'Todo not found' });
    }

    Object.keys(req.body).forEach(key => {
      todo[key] = req.body[key];
    });
    await todo.save();
    res.json(todo);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete a todo
router.delete('/:id', auth, async (req, res) => {
  try {
    const todo = await Todo.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!todo) {
      return res.status(404).json({ message: 'Todo not found' });
    }
    res.json({ message: 'Todo deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Rate a todo
router.post('/:id/rate', auth, async (req, res) => {
  try {
    const { rating } = req.body;
    if (rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    const todo = await Todo.findOne({ _id: req.params.id, user: req.user._id });
    if (!todo) {
      return res.status(404).json({ message: 'Todo not found' });
    }

    todo.rating = rating;
    await todo.save();
    res.json(todo);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get todo statistics using MongoDB Aggregation
router.get('/stats', auth, async (req, res) => {
  try {
    const stats = await Todo.aggregate([
      {
        $match: { user: req.user._id }
      },
      {
        $group: {
          _id: null,
          totalTodos: { $sum: 1 },
          completedTodos: {
            $sum: { $cond: ['$completed', 1, 0] }
          },
          averageRating: { $avg: '$rating' },
          highestRated: { $max: '$rating' },
          lowestRated: { $min: '$rating' }
        }
      },
      {
        $project: {
          _id: 0,
          totalTodos: 1,
          completedTodos: 1,
          pendingTodos: { $subtract: ['$totalTodos', '$completedTodos'] },
          averageRating: { $round: ['$averageRating', 1] },
          highestRated: 1,
          lowestRated: 1
        }
      }
    ]);

    res.json(stats[0] || {
      totalTodos: 0,
      completedTodos: 0,
      pendingTodos: 0,
      averageRating: 0,
      highestRated: 0,
      lowestRated: 0
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
